import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

const IVR_EXT_START = 9000
const IVR_EXT_END = 9999

// Get next available IVR extension
async function getNextIvrExtension(tenantId: string): Promise<string> {
  // Get all extensions in use (IVRs + regular extensions)
  const [ivrExtensions, regularExtensions] = await Promise.all([
    prisma.ivrMenu.findMany({
      where: { tenantId },
      select: { extension: true },
    }),
    prisma.extension.findMany({
      where: { tenantId },
      select: { extensionNumber: true },
    }),
  ])

  const usedExtensions = new Set([
    ...ivrExtensions.map((e) => e.extension),
    ...regularExtensions.map((e) => e.extensionNumber),
  ])

  for (let ext = IVR_EXT_START; ext <= IVR_EXT_END; ext++) {
    if (!usedExtensions.has(ext.toString())) {
      return ext.toString()
    }
  }

  throw new Error("No available extensions in IVR range (9000-9999)")
}

// GET /api/ivr - List IVR menus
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
      return NextResponse.json({ ivrMenus: [] })
    }

    const ivrMenus = await prisma.ivrMenu.findMany({
      where: { tenantId: queryTenantId },
      include: {
        options: {
          orderBy: { digit: "asc" },
        },
        subMenus: {
          select: { id: true, name: true, extension: true },
        },
        parentIvr: {
          select: { id: true, name: true, extension: true },
        },
      },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({ ivrMenus })
  } catch (error) {
    console.error("Error fetching IVR menus:", error)
    return NextResponse.json(
      { error: "Failed to fetch IVR menus" },
      { status: 500 }
    )
  }
}

// POST /api/ivr - Create IVR menu
export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin" && session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const body = await req.json()
    const {
      name,
      description,
      directDialEnabled,
      greetingType,
      greetingText,
      greetingFile,
      greetingVoiceId,
      timeout,
      timeoutRetries,
      timeoutAction,
      timeoutDestType,
      timeoutDestination,
      invalidRetries,
      invalidAction,
      invalidDestType,
      invalidDestination,
      parentIvrId,
      options,
      tenantId,
    } = body

    // Determine tenant
    let targetTenantId: string | undefined
    if (session.user.role === "superadmin" && tenantId) {
      targetTenantId = tenantId
    } else if (session.user.tenantId) {
      targetTenantId = session.user.tenantId
    }

    if (!targetTenantId) {
      return NextResponse.json(
        { error: "Tenant ID required" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      )
    }

    // Auto-assign extension
    const extension = await getNextIvrExtension(targetTenantId)

    // Create IVR menu with options
    const ivrMenu = await prisma.ivrMenu.create({
      data: {
        name,
        description,
        extension,
        directDialEnabled: directDialEnabled ?? false,
        greetingType: greetingType ?? "tts",
        greetingText,
        greetingFile,
        greetingVoiceId,
        timeout: timeout ?? 10,
        timeoutRetries: timeoutRetries ?? 3,
        timeoutAction: timeoutAction ?? "replay",
        timeoutDestType,
        timeoutDestination,
        invalidRetries: invalidRetries ?? 3,
        invalidAction: invalidAction ?? "replay",
        invalidDestType,
        invalidDestination,
        parentIvrId,
        tenantId: targetTenantId,
        options: options
          ? {
              create: options.map(
                (opt: {
                  digit: string
                  label?: string
                  destType: string
                  destination?: string
                  enabled?: boolean
                }) => ({
                  digit: opt.digit,
                  label: opt.label,
                  destType: opt.destType,
                  destination: opt.destination,
                  enabled: opt.enabled ?? true,
                })
              ),
            }
          : undefined,
      },
      include: {
        options: true,
      },
    })

    return NextResponse.json(ivrMenu, { status: 201 })
  } catch (error) {
    console.error("Error creating IVR menu:", error)
    if (
      error instanceof Error &&
      error.message.includes("No available extensions")
    ) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json(
      { error: "Failed to create IVR menu" },
      { status: 500 }
    )
  }
}


