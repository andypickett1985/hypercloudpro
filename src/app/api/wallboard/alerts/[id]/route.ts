import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/wallboard/alerts/[id] - Get single alert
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

    const alert = await prisma.wallboardAlert.findUnique({
      where: { id },
    })

    if (!alert) {
      return NextResponse.json({ error: "Alert not found" }, { status: 404 })
    }

    if (
      session.user.role !== "superadmin" &&
      alert.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json(alert)
  } catch (error) {
    console.error("Error fetching alert:", error)
    return NextResponse.json(
      { error: "Failed to fetch alert" },
      { status: 500 }
    )
  }
}

// PATCH /api/wallboard/alerts/[id] - Update alert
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

    const existing = await prisma.wallboardAlert.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Alert not found" }, { status: 404 })
    }

    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const {
      name,
      description,
      metric,
      operator,
      threshold,
      severity,
      soundEnabled,
      soundFile,
      callGroupId,
      enabled,
    } = body

    const alert = await prisma.wallboardAlert.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(metric !== undefined && { metric }),
        ...(operator !== undefined && { operator }),
        ...(threshold !== undefined && { threshold }),
        ...(severity !== undefined && { severity }),
        ...(soundEnabled !== undefined && { soundEnabled }),
        ...(soundFile !== undefined && { soundFile }),
        ...(callGroupId !== undefined && { callGroupId }),
        ...(enabled !== undefined && { enabled }),
      },
    })

    return NextResponse.json(alert)
  } catch (error) {
    console.error("Error updating alert:", error)
    return NextResponse.json(
      { error: "Failed to update alert" },
      { status: 500 }
    )
  }
}

// DELETE /api/wallboard/alerts/[id] - Delete alert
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

    const existing = await prisma.wallboardAlert.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Alert not found" }, { status: 404 })
    }

    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await prisma.wallboardAlert.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting alert:", error)
    return NextResponse.json(
      { error: "Failed to delete alert" },
      { status: 500 }
    )
  }
}


