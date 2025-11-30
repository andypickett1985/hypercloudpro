import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/call-groups/[id] - Get single call group
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { id } = await params

    const callGroup = await prisma.callGroup.findUnique({
      where: { id },
      include: {
        members: {
          orderBy: { priority: "asc" },
        },
        tenant: {
          select: { id: true, name: true, domain: true },
        },
      },
    })

    if (!callGroup) {
      return NextResponse.json({ error: "Call group not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      callGroup.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json(callGroup)
  } catch (error) {
    console.error("Error fetching call group:", error)
    return NextResponse.json(
      { error: "Failed to fetch call group" },
      { status: 500 }
    )
  }
}

// PATCH /api/call-groups/[id] - Update call group
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin" && session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params
    const body = await req.json()

    const existing = await prisma.callGroup.findUnique({
      where: { id },
      include: { members: true },
    })

    if (!existing) {
      return NextResponse.json({ error: "Call group not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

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
      enabled,
      members,
    } = body

    // Update call group with transaction
    const callGroup = await prisma.$transaction(async (tx) => {
      // Update main call group
      const updated = await tx.callGroup.update({
        where: { id },
        data: {
          ...(name !== undefined && { name }),
          ...(description !== undefined && { description }),
          ...(strategy !== undefined && { strategy }),
          ...(callerIdPrefix !== undefined && { callerIdPrefix }),
          ...(ringTimeout !== undefined && { ringTimeout }),
          ...(holdMusicFile !== undefined && { holdMusicFile }),
          ...(ringMusicFile !== undefined && { ringMusicFile }),
          ...(greetingFile !== undefined && { greetingFile }),
          ...(greetingText !== undefined && { greetingText }),
          ...(greetingVoiceId !== undefined && { greetingVoiceId }),
          ...(queueEnabled !== undefined && { queueEnabled }),
          ...(maxQueueSize !== undefined && { maxQueueSize }),
          ...(maxWaitTime !== undefined && { maxWaitTime }),
          ...(queueAnnouncePosition !== undefined && { queueAnnouncePosition }),
          ...(queueAnnounceWaitTime !== undefined && { queueAnnounceWaitTime }),
          ...(queueAnnounceInterval !== undefined && { queueAnnounceInterval }),
          ...(queueAnnouncementFile !== undefined && { queueAnnouncementFile }),
          ...(queueMusicFile !== undefined && { queueMusicFile }),
          ...(exitAction !== undefined && { exitAction }),
          ...(exitDestType !== undefined && { exitDestType }),
          ...(exitDestination !== undefined && { exitDestination }),
          ...(exitKey !== undefined && { exitKey }),
          ...(noAnswerAction !== undefined && { noAnswerAction }),
          ...(noAnswerDestType !== undefined && { noAnswerDestType }),
          ...(noAnswerDestination !== undefined && { noAnswerDestination }),
          ...(enabled !== undefined && { enabled }),
        },
      })

      // Update members if provided
      if (members !== undefined) {
        // Delete existing members
        await tx.callGroupMember.deleteMany({
          where: { callGroupId: id },
        })

        // Create new members
        if (members && members.length > 0) {
          await tx.callGroupMember.createMany({
            data: members.map(
              (m: {
                memberType: string
                destination: string
                timeout?: number
                delay?: number
                priority?: number
                enabled?: boolean
              }, index: number) => ({
                callGroupId: id,
                memberType: m.memberType || "extension",
                destination: m.destination,
                timeout: m.timeout ?? 20,
                delay: m.delay ?? 0,
                priority: m.priority ?? index,
                enabled: m.enabled ?? true,
              })
            ),
          })
        }
      }

      return updated
    })

    // Fetch updated call group with relations
    const result = await prisma.callGroup.findUnique({
      where: { id },
      include: {
        members: {
          orderBy: { priority: "asc" },
        },
      },
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error("Error updating call group:", error)
    return NextResponse.json(
      { error: "Failed to update call group" },
      { status: 500 }
    )
  }
}

// DELETE /api/call-groups/[id] - Delete call group
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin" && session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params

    const existing = await prisma.callGroup.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Call group not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Delete call group (members will be cascade deleted)
    await prisma.callGroup.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting call group:", error)
    return NextResponse.json(
      { error: "Failed to delete call group" },
      { status: 500 }
    )
  }
}


