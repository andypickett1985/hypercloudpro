import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/db"

// GET - Export contacts as CSV
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const source = searchParams.get("source") // filter by source
    const tenantId = session.user.role === "superadmin" 
      ? searchParams.get("tenantId") || session.user.tenantId
      : session.user.tenantId

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    const where: any = { tenantId }
    if (source) {
      where.source = source
    }

    const contacts = await prisma.contact.findMany({
      where,
      orderBy: [
        { firstName: "asc" },
        { lastName: "asc" },
      ],
    })

    // Build CSV content
    const headers = ["firstName", "lastName", "company", "phoneNumber", "phoneAlt", "email", "notes"]
    const rows = contacts.map((contact) => {
      return headers.map((header) => {
        const value = contact[header as keyof typeof contact]
        if (value === null || value === undefined) return ""
        // Escape quotes and wrap in quotes if contains comma
        const stringValue = String(value)
        if (stringValue.includes(",") || stringValue.includes('"') || stringValue.includes("\n")) {
          return `"${stringValue.replace(/"/g, '""')}"`
        }
        return stringValue
      }).join(",")
    })

    const csv = [headers.join(","), ...rows].join("\n")

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="contacts-${new Date().toISOString().split("T")[0]}.csv"`,
      },
    })
  } catch (error) {
    console.error("Export error:", error)
    return NextResponse.json({ error: "Failed to export contacts" }, { status: 500 })
  }
}

