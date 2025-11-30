import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET - Get single call flow
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const callFlow = await prisma.callFlow.findUnique({
      where: { id: params.id },
      include: {
        tenant: { select: { id: true, name: true, domain: true } },
        phoneNumbers: { select: { id: true, number: true, name: true } },
      },
    })

    if (!callFlow) {
      return NextResponse.json({ error: "Call flow not found" }, { status: 404 })
    }

    // Check tenant access
    if (
      session.user.role !== "superadmin" &&
      callFlow.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json(callFlow)
  } catch (error) {
    console.error("Call flow fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch call flow" }, { status: 500 })
  }
}

// PUT - Update call flow
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can update call flows
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingFlow = await prisma.callFlow.findUnique({
      where: { id: params.id },
    })

    if (!existingFlow) {
      return NextResponse.json({ error: "Call flow not found" }, { status: 404 })
    }

    // Check tenant access
    if (
      session.user.role !== "superadmin" &&
      existingFlow.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await req.json()
    const { name, description, nodes, edges, viewport, enabled } = body

    const callFlow = await prisma.callFlow.update({
      where: { id: params.id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(nodes !== undefined && { nodes }),
        ...(edges !== undefined && { edges }),
        ...(viewport !== undefined && { viewport }),
        ...(enabled !== undefined && { enabled }),
      },
      include: {
        tenant: { select: { id: true, name: true, domain: true } },
        phoneNumbers: { select: { id: true, number: true, name: true } },
      },
    })

    return NextResponse.json(callFlow)
  } catch (error) {
    console.error("Call flow update error:", error)
    return NextResponse.json({ error: "Failed to update call flow" }, { status: 500 })
  }
}

// DELETE - Delete call flow
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can delete call flows
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingFlow = await prisma.callFlow.findUnique({
      where: { id: params.id },
      include: { phoneNumbers: true },
    })

    if (!existingFlow) {
      return NextResponse.json({ error: "Call flow not found" }, { status: 404 })
    }

    // Check tenant access
    if (
      session.user.role !== "superadmin" &&
      existingFlow.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if any phone numbers are using this flow
    if (existingFlow.phoneNumbers.length > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete: ${existingFlow.phoneNumbers.length} phone number(s) are using this flow`,
        },
        { status: 400 }
      )
    }

    await prisma.callFlow.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Call flow delete error:", error)
    return NextResponse.json({ error: "Failed to delete call flow" }, { status: 500 })
  }
}
