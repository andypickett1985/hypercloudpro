import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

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

    const phoneNumber = await prisma.phoneNumber.findUnique({
      where: { id },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        timeCondition: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!phoneNumber) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    // Check access
    if (session.user.role !== "superadmin" && phoneNumber.tenantId !== session.user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    return NextResponse.json(phoneNumber)
  } catch (error) {
    console.error("Error fetching phone number:", error)
    return NextResponse.json(
      { error: "Failed to fetch phone number" },
      { status: 500 }
    )
  }
}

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

    // Check if phone number exists and user has access
    const existing = await prisma.phoneNumber.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    if (session.user.role !== "superadmin" && existing.tenantId !== session.user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { 
      name, 
      description,
      callerIdPrefix, 
      callerIdName, 
      routeType, 
      routeDestination,
      timeConditionId,
      enabled 
    } = body

    const phoneNumber = await prisma.phoneNumber.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(callerIdPrefix !== undefined && { callerIdPrefix }),
        ...(callerIdName !== undefined && { callerIdName }),
        ...(routeType !== undefined && { routeType }),
        ...(routeDestination !== undefined && { routeDestination }),
        ...(timeConditionId !== undefined && { timeConditionId: timeConditionId || null }),
        ...(enabled !== undefined && { enabled }),
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        timeCondition: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return NextResponse.json(phoneNumber)
  } catch (error) {
    console.error("Error updating phone number:", error)
    return NextResponse.json(
      { error: "Failed to update phone number" },
      { status: 500 }
    )
  }
}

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

    // Check if phone number exists and user has access
    const existing = await prisma.phoneNumber.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    if (session.user.role !== "superadmin" && existing.tenantId !== session.user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await prisma.phoneNumber.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting phone number:", error)
    return NextResponse.json(
      { error: "Failed to delete phone number" },
      { status: 500 }
    )
  }
}


