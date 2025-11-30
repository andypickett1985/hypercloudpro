import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/compliance-phrases/[id] - Get single phrase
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

    const phrase = await prisma.compliancePhrase.findUnique({
      where: { id },
    })

    if (!phrase) {
      return NextResponse.json({ error: "Phrase not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      phrase.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json(phrase)
  } catch (error) {
    console.error("Error fetching phrase:", error)
    return NextResponse.json(
      { error: "Failed to fetch phrase" },
      { status: 500 }
    )
  }
}

// PATCH /api/compliance-phrases/[id] - Update phrase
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

    const existing = await prisma.compliancePhrase.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Phrase not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { phrase, description, required, sortOrder, enabled } = body

    const compliancePhrase = await prisma.compliancePhrase.update({
      where: { id },
      data: {
        ...(phrase !== undefined && { phrase }),
        ...(description !== undefined && { description }),
        ...(required !== undefined && { required }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(enabled !== undefined && { enabled }),
      },
    })

    return NextResponse.json(compliancePhrase)
  } catch (error) {
    console.error("Error updating phrase:", error)
    return NextResponse.json(
      { error: "Failed to update phrase" },
      { status: 500 }
    )
  }
}

// DELETE /api/compliance-phrases/[id] - Delete phrase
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

    const existing = await prisma.compliancePhrase.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Phrase not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await prisma.compliancePhrase.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting phrase:", error)
    return NextResponse.json(
      { error: "Failed to delete phrase" },
      { status: 500 }
    )
  }
}


