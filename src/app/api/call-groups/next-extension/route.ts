import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

const CALLGROUP_EXT_START = 8000
const CALLGROUP_EXT_END = 8999

// GET /api/call-groups/next-extension - Get next available call group extension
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

    // Get all extensions in use (CallGroups + regular extensions + IVRs)
    const [callGroupExtensions, regularExtensions, ivrExtensions] = await Promise.all([
      prisma.callGroup.findMany({
        where: { tenantId: queryTenantId },
        select: { extension: true },
      }),
      prisma.extension.findMany({
        where: { tenantId: queryTenantId },
        select: { extensionNumber: true },
      }),
      prisma.ivrMenu.findMany({
        where: { tenantId: queryTenantId },
        select: { extension: true },
      }),
    ])

    const usedExtensions = new Set([
      ...callGroupExtensions.map((e) => e.extension),
      ...regularExtensions.map((e) => e.extensionNumber),
      ...ivrExtensions.map((e) => e.extension),
    ])

    // Find next available
    for (let ext = CALLGROUP_EXT_START; ext <= CALLGROUP_EXT_END; ext++) {
      if (!usedExtensions.has(ext.toString())) {
        return NextResponse.json({
          extension: ext.toString(),
          range: { start: CALLGROUP_EXT_START, end: CALLGROUP_EXT_END },
        })
      }
    }

    return NextResponse.json(
      { error: "No available extensions in Call Group range (8000-8999)" },
      { status: 400 }
    )
  } catch (error) {
    console.error("Error getting next call group extension:", error)
    return NextResponse.json(
      { error: "Failed to get next extension" },
      { status: 500 }
    )
  }
}


