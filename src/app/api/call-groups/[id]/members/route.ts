import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/call-groups/[id]/members - Get members of a call group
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

    return NextResponse.json({ members: callGroup.members })
  } catch (error) {
    console.error("Error fetching members:", error)
    return NextResponse.json(
      { error: "Failed to fetch members" },
      { status: 500 }
    )
  }
}

// POST /api/call-groups/[id]/members - Add a member to a call group
export async function POST(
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
    const { memberType, destination, timeout, delay, priority, enabled } = body

    const callGroup = await prisma.callGroup.findUnique({
      where: { id },
      include: { members: true },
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

    if (!destination) {
      return NextResponse.json(
        { error: "Destination is required" },
        { status: 400 }
      )
    }

    // Get next priority if not provided
    const maxPriority = callGroup.members.reduce(
      (max, m) => Math.max(max, m.priority),
      -1
    )

    const member = await prisma.callGroupMember.create({
      data: {
        callGroupId: id,
        memberType: memberType || "extension",
        destination,
        timeout: timeout ?? 20,
        delay: delay ?? 0,
        priority: priority ?? maxPriority + 1,
        enabled: enabled ?? true,
      },
    })

    return NextResponse.json(member, { status: 201 })
  } catch (error) {
    console.error("Error adding member:", error)
    return NextResponse.json(
      { error: "Failed to add member" },
      { status: 500 }
    )
  }
}

// DELETE /api/call-groups/[id]/members - Remove a member from a call group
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
    const { searchParams } = new URL(req.url)
    const memberId = searchParams.get("memberId")

    if (!memberId) {
      return NextResponse.json(
        { error: "Member ID is required" },
        { status: 400 }
      )
    }

    const callGroup = await prisma.callGroup.findUnique({
      where: { id },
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

    await prisma.callGroupMember.delete({
      where: { id: memberId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error removing member:", error)
    return NextResponse.json(
      { error: "Failed to remove member" },
      { status: 500 }
    )
  }
}


