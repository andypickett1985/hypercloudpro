import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/db"

// POST - Bulk import contacts from CSV data
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can bulk import
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await req.json()
    const { contacts, tenantId: requestTenantId } = body

    // Determine tenant ID
    let tenantId = session.user.tenantId
    if (session.user.role === "superadmin" && requestTenantId) {
      tenantId = requestTenantId
    }

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return NextResponse.json(
        { error: "No contacts provided" },
        { status: 400 }
      )
    }

    // Limit bulk import to 1000 contacts at a time
    if (contacts.length > 1000) {
      return NextResponse.json(
        { error: "Maximum 1000 contacts per import" },
        { status: 400 }
      )
    }

    const results = {
      created: 0,
      skipped: 0,
      errors: [] as { row: number; error: string }[],
    }

    // Process contacts one by one (could be optimized with createMany)
    for (let i = 0; i < contacts.length; i++) {
      const row = contacts[i]
      
      try {
        // Validate required fields
        if (!row.firstName || !row.phoneNumber) {
          results.errors.push({
            row: i + 1,
            error: "First name and phone number are required",
          })
          results.skipped++
          continue
        }

        // Normalize phone number
        const normalizedPhone = row.phoneNumber.toString().replace(/[\s\-\(\)]/g, "")

        // Check if contact with same phone already exists
        const existing = await prisma.contact.findFirst({
          where: {
            tenantId,
            phoneNumber: normalizedPhone,
          },
        })

        if (existing) {
          results.skipped++
          continue
        }

        // Create contact
        await prisma.contact.create({
          data: {
            firstName: row.firstName.trim(),
            lastName: row.lastName?.trim() || null,
            company: row.company?.trim() || null,
            phoneNumber: normalizedPhone,
            phoneAlt: row.phoneAlt 
              ? row.phoneAlt.toString().replace(/[\s\-\(\)]/g, "") 
              : null,
            email: row.email?.trim() || null,
            notes: row.notes?.trim() || null,
            source: "csv",
            tenantId,
          },
        })

        results.created++
      } catch (error: any) {
        results.errors.push({
          row: i + 1,
          error: error.message || "Unknown error",
        })
        results.skipped++
      }
    }

    return NextResponse.json(results)
  } catch (error) {
    console.error("Bulk import error:", error)
    return NextResponse.json({ error: "Failed to import contacts" }, { status: 500 })
  }
}

// DELETE - Bulk delete contacts
export async function DELETE(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can bulk delete
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await req.json()
    const { ids, source, tenantId: requestTenantId } = body

    // Determine tenant ID
    let tenantId = session.user.tenantId
    if (session.user.role === "superadmin" && requestTenantId) {
      tenantId = requestTenantId
    }

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    let deleted = 0

    if (ids && Array.isArray(ids) && ids.length > 0) {
      // Delete specific contacts by ID
      const result = await prisma.contact.deleteMany({
        where: {
          id: { in: ids },
          tenantId,
        },
      })
      deleted = result.count
    } else if (source) {
      // Delete all contacts from a specific source
      const result = await prisma.contact.deleteMany({
        where: {
          tenantId,
          source,
        },
      })
      deleted = result.count
    } else {
      return NextResponse.json(
        { error: "Must provide either ids or source" },
        { status: 400 }
      )
    }

    return NextResponse.json({ deleted })
  } catch (error) {
    console.error("Bulk delete error:", error)
    return NextResponse.json({ error: "Failed to delete contacts" }, { status: 500 })
  }
}

