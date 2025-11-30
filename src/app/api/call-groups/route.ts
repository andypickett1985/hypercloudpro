import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

const CALLGROUP_EXT_START = 8000
const CALLGROUP_EXT_END = 8999

// Get next available call group extension
async function getNextCallGroupExtension(tenantId: string): Promise<string> {
  // Get all extensions in use (CallGroups + regular extensions + IVRs)
  const [callGroupExtensions, regularExtensions, ivrExtensions] = await Promise.all([
    prisma.callGroup.findMany({
      where: { tenantId },
      select: { extension: true },
    }),
    prisma.extension.findMany({
      where: { tenantId },
      select: { extensionNumber: true },
    }),
    prisma.ivrMenu.findMany({
      where: { tenantId },
      select: { extension: true },
    }),
  ])

  const usedExtensions = new Set([
    ...callGroupExtensions.map((e) => e.extension),
    ...regularExtensions.map((e) => e.extensionNumber),
    ...ivrExtensions.map((e) => e.extension),
  ])

  for (let ext = CALLGROUP_EXT_START; ext <= CALLGROUP_EXT_END; ext++) {
    if (!usedExtensions.has(ext.toString())) {
      return ext.toString()
    }
  }

  throw new Error("No available extensions in Call Group range (8000-8999)")
}

// GET /api/call-groups - List call groups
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
      return NextResponse.json({ callGroups: [] })
    }

    const callGroups = await prisma.callGroup.findMany({
      where: { tenantId: queryTenantId },
      include: {
        members: {
          orderBy: { priority: "asc" },
        },
      },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({ callGroups })
  } catch (error) {
    console.error("Error fetching call groups:", error)
    return NextResponse.json(
      { error: "Failed to fetch call groups" },
      { status: 500 }
    )
  }
}

// POST /api/call-groups - Create call group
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
      strategy,
      callerIdPrefix,
      ringTimeout,
      holdMusicFile,
      ringMusicFile,
      greetingFile,
      greetingText,
      greetingVoiceId,
      queueEnabled,
      maxQueueSize,
      maxWaitTime,
      queueAnnouncePosition,
      queueAnnounceWaitTime,
      queueAnnounceInterval,
      queueAnnouncementFile,
      queueMusicFile,
      exitAction,
      exitDestType,
      exitDestination,
      exitKey,
      noAnswerAction,
      noAnswerDestType,
      noAnswerDestination,
      members,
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
    const extension = await getNextCallGroupExtension(targetTenantId)

    // Create call group with members
    const callGroup = await prisma.callGroup.create({
      data: {
        name,
        description,
        extension,
        strategy: strategy ?? "simultaneous",
        callerIdPrefix,
        ringTimeout: ringTimeout ?? 30,
        holdMusicFile,
        ringMusicFile,
        greetingFile,
        greetingText,
        greetingVoiceId,
        queueEnabled: queueEnabled ?? false,
        maxQueueSize: maxQueueSize ?? 10,
        maxWaitTime: maxWaitTime ?? 300,
        queueAnnouncePosition: queueAnnouncePosition ?? true,
        queueAnnounceWaitTime: queueAnnounceWaitTime ?? false,
        queueAnnounceInterval: queueAnnounceInterval ?? 30,
        queueAnnouncementFile,
        queueMusicFile,
        exitAction: exitAction ?? "voicemail",
        exitDestType,
        exitDestination,
        exitKey,
        noAnswerAction: noAnswerAction ?? "queue",
        noAnswerDestType,
        noAnswerDestination,
        tenantId: targetTenantId,
        members: members
          ? {
              create: members.map(
                (m: {
                  memberType: string
                  destination: string
                  timeout?: number
                  delay?: number
                  priority?: number
                  enabled?: boolean
                }, index: number) => ({
                  memberType: m.memberType || "extension",
                  destination: m.destination,
                  timeout: m.timeout ?? 20,
                  delay: m.delay ?? 0,
                  priority: m.priority ?? index,
                  enabled: m.enabled ?? true,
                })
              ),
            }
          : undefined,
      },
      include: {
        members: {
          orderBy: { priority: "asc" },
        },
      },
    })

    return NextResponse.json(callGroup, { status: 201 })
  } catch (error) {
    console.error("Error creating call group:", error)
    if (
      error instanceof Error &&
      error.message.includes("No available extensions")
    ) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json(
      { error: "Failed to create call group" },
      { status: 500 }
    )
  }
}


