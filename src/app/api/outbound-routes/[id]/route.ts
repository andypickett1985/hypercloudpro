import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// PATCH /api/outbound-routes/[id] - Update an outbound route
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { id } = await params
    const body = await req.json()

    // Get existing route
    const existing = await prisma.outboundRoute.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Route not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { name, pattern, priority, providerId, failoverProviderId, enabled } = body

    // Validate regex if pattern is being updated
    if (pattern !== undefined) {
      try {
        new RegExp(pattern)
      } catch (e) {
        return NextResponse.json(
          { error: "Invalid regex pattern" },
          { status: 400 }
        )
      }
    }

    const route = await prisma.outboundRoute.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(pattern !== undefined && { pattern }),
        ...(priority !== undefined && { priority }),
        ...(providerId !== undefined && { providerId }),
        ...(failoverProviderId !== undefined && { failoverProviderId: failoverProviderId || null }),
        ...(enabled !== undefined && { enabled }),
      },
      include: {
        provider: {
          select: { id: true, name: true, description: true },
        },
        failoverProvider: {
          select: { id: true, name: true, description: true },
        },
      },
    })

    return NextResponse.json(route)
  } catch (error) {
    console.error("Error updating outbound route:", error)
    return NextResponse.json(
      { error: "Failed to update outbound route" },
      { status: 500 }
    )
  }
}

// DELETE /api/outbound-routes/[id] - Delete an outbound route
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { id } = await params

    // Get existing route
    const existing = await prisma.outboundRoute.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Route not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await prisma.outboundRoute.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting outbound route:", error)
    return NextResponse.json(
      { error: "Failed to delete outbound route" },
      { status: 500 }
    )
  }
}


