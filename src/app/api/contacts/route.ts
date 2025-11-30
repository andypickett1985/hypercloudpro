import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/db"

// GET - List contacts with search and pagination
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") || ""
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")
    const source = searchParams.get("source") // filter by source: manual, microsoft365, csv
    const tenantId = session.user.role === "superadmin" 
      ? searchParams.get("tenantId") || session.user.tenantId
      : session.user.tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    const where: any = { tenantId }

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { company: { contains: search, mode: "insensitive" } },
        { phoneNumber: { contains: search, mode: "insensitive" } },
        { phoneAlt: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ]
    }

    if (source) {
      where.source = source
    }

    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        orderBy: [
          { firstName: "asc" },
          { lastName: "asc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.contact.count({ where }),
    ])

    return NextResponse.json({
      contacts,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("Contacts fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch contacts" }, { status: 500 })
  }
}

// POST - Create new contact
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can create contacts
    if (session.user.role === "user") {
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
      source = "manual",
      externalId,
      tenantId: requestTenantId,
    } = body

    // Determine tenant ID
    let tenantId = session.user.tenantId
    if (session.user.role === "superadmin" && requestTenantId) {
      tenantId = requestTenantId
    }

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    if (!firstName || !phoneNumber) {
      return NextResponse.json(
        { error: "First name and phone number are required" },
        { status: 400 }
      )
    }

    // Normalize phone number (remove spaces, dashes, etc.)
    const normalizedPhone = phoneNumber.replace(/[\s\-\(\)]/g, "")

    const contact = await prisma.contact.create({
      data: {
        firstName,
        lastName: lastName || null,
        company: company || null,
        phoneNumber: normalizedPhone,
        phoneAlt: phoneAlt ? phoneAlt.replace(/[\s\-\(\)]/g, "") : null,
        email: email || null,
        notes: notes || null,
        source,
        externalId: externalId || null,
        tenantId,
      },
    })

    return NextResponse.json(contact)
  } catch (error) {
    console.error("Contact create error:", error)
    return NextResponse.json({ error: "Failed to create contact" }, { status: 500 })
  }
}

