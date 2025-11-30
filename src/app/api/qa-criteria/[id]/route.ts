import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/qa-criteria/[id] - Get single criterion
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

    const criterion = await prisma.qACriterion.findUnique({
      where: { id },
    })

    if (!criterion) {
      return NextResponse.json({ error: "Criterion not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      criterion.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json(criterion)
  } catch (error) {
    console.error("Error fetching criterion:", error)
    return NextResponse.json(
      { error: "Failed to fetch criterion" },
      { status: 500 }
    )
  }
}

// PATCH /api/qa-criteria/[id] - Update criterion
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

    const existing = await prisma.qACriterion.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Criterion not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { name, description, weight, maxScore, sortOrder, enabled } = body

    const criterion = await prisma.qACriterion.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(weight !== undefined && { weight }),
        ...(maxScore !== undefined && { maxScore }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(enabled !== undefined && { enabled }),
      },
    })

    return NextResponse.json(criterion)
  } catch (error) {
    console.error("Error updating criterion:", error)
    return NextResponse.json(
      { error: "Failed to update criterion" },
      { status: 500 }
    )
  }
}

// DELETE /api/qa-criteria/[id] - Delete criterion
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

    const existing = await prisma.qACriterion.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Criterion not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await prisma.qACriterion.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting criterion:", error)
    return NextResponse.json(
      { error: "Failed to delete criterion" },
      { status: 500 }
    )
  }
}


