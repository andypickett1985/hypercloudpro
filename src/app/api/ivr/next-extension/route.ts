import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

const IVR_EXT_START = 9000
const IVR_EXT_END = 9999

// GET /api/ivr/next-extension - Get next available IVR extension
export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId")

    // Determine tenant
    let queryTenantId: string | undefined
    if (session.user.role === "superadmin" && tenantId) {
      queryTenantId = tenantId
    } else if (session.user.tenantId) {
      queryTenantId = session.user.tenantId
    }

    if (!queryTenantId) {
      return NextResponse.json(
        { error: "Tenant ID required" },
        { status: 400 }
      )
    }

    // Get all extensions in use (IVRs + regular extensions)
    const [ivrExtensions, regularExtensions] = await Promise.all([
      prisma.ivrMenu.findMany({
        where: { tenantId: queryTenantId },
        select: { extension: true },
      }),
      prisma.extension.findMany({
        where: { tenantId: queryTenantId },
        select: { extensionNumber: true },
      }),
    ])

    const usedExtensions = new Set([
      ...ivrExtensions.map((e) => e.extension),
      ...regularExtensions.map((e) => e.extensionNumber),
    ])

    // Find next available
    for (let ext = IVR_EXT_START; ext <= IVR_EXT_END; ext++) {
      if (!usedExtensions.has(ext.toString())) {
        return NextResponse.json({
          extension: ext.toString(),
          range: { start: IVR_EXT_START, end: IVR_EXT_END },
        })
      }
    }

    return NextResponse.json(
      { error: "No available extensions in IVR range (9000-9999)" },
      { status: 400 }
    )
  } catch (error) {
    console.error("Error getting next IVR extension:", error)
    return NextResponse.json(
      { error: "Failed to get next extension" },
      { status: 500 }
    )
  }
}


