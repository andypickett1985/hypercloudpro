import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/db"

// GET - Get single contact
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const contact = await prisma.contact.findUnique({
      where: { id: params.id },
    })

    if (!contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 })
    }

    // Check tenant access
    if (
      session.user.role !== "superadmin" &&
      contact.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json(contact)
  } catch (error) {
    console.error("Contact fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch contact" }, { status: 500 })
  }
}

// PATCH - Update contact
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can update contacts
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingContact = await prisma.contact.findUnique({
      where: { id: params.id },
    })

    if (!existingContact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 })
    }

    // Check tenant access
    if (
      session.user.role !== "superadmin" &&
      existingContact.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await req.json()
    const {
      firstName,
      lastName,
      company,
      phoneNumber,
      phoneAlt,
      email,
      notes,
    } = body

    const contact = await prisma.contact.update({
      where: { id: params.id },
      data: {
        ...(firstName !== undefined && { firstName }),
        ...(lastName !== undefined && { lastName }),
        ...(company !== undefined && { company }),
        ...(phoneNumber !== undefined && { 
          phoneNumber: phoneNumber.replace(/[\s\-\(\)]/g, "") 
        }),
        ...(phoneAlt !== undefined && { 
          phoneAlt: phoneAlt ? phoneAlt.replace(/[\s\-\(\)]/g, "") : null 
        }),
        ...(email !== undefined && { email }),
        ...(notes !== undefined && { notes }),
      },
    })

    return NextResponse.json(contact)
  } catch (error) {
    console.error("Contact update error:", error)
    return NextResponse.json({ error: "Failed to update contact" }, { status: 500 })
  }
}

// DELETE - Delete contact
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can delete contacts
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingContact = await prisma.contact.findUnique({
      where: { id: params.id },
    })

    if (!existingContact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 })
    }

    // Check tenant access
    if (
      session.user.role !== "superadmin" &&
      existingContact.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await prisma.contact.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Contact delete error:", error)
    return NextResponse.json({ error: "Failed to delete contact" }, { status: 500 })
  }
}

