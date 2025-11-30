import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/compliance-phrases - List compliance phrases
export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId")

    // Determine tenant
    let queryTenantId: string | undefined
    if (session.user.role === "superadmin" && tenantId) {
      queryTenantId = tenantId
    } else if (session.user.tenantId) {
      queryTenantId = session.user.tenantId
    }

    if (!queryTenantId) {
      return NextResponse.json({ phrases: [] })
    }

    const phrases = await prisma.compliancePhrase.findMany({
      where: { tenantId: queryTenantId },
      orderBy: { sortOrder: "asc" },
    })

    return NextResponse.json({ phrases })
  } catch (error) {
    console.error("Error fetching compliance phrases:", error)
    return NextResponse.json(
      { error: "Failed to fetch compliance phrases" },
      { status: 500 }
    )
  }
}

// POST /api/compliance-phrases - Create compliance phrase
export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin" && session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const body = await req.json()
    const { phrase, description, required, sortOrder, enabled, tenantId } = body

    // Determine tenant
    let targetTenantId: string | undefined
    if (session.user.role === "superadmin" && tenantId) {
      targetTenantId = tenantId
    } else if (session.user.tenantId) {
      targetTenantId = session.user.tenantId
    }

    if (!targetTenantId) {
      return NextResponse.json(
        { error: "Tenant ID required" },
        { status: 400 }
      )
    }

    if (!phrase) {
      return NextResponse.json(
        { error: "Phrase is required" },
        { status: 400 }
      )
    }

    // Get max sortOrder for this tenant
    const maxSortOrder = await prisma.compliancePhrase.aggregate({
      where: { tenantId: targetTenantId },
      _max: { sortOrder: true },
    })

    const compliancePhrase = await prisma.compliancePhrase.create({
      data: {
        phrase,
        description,
        required: required ?? true,
        sortOrder: sortOrder ?? (maxSortOrder._max.sortOrder ?? 0) + 1,
        enabled: enabled ?? true,
        tenantId: targetTenantId,
      },
    })

    return NextResponse.json(compliancePhrase, { status: 201 })
  } catch (error) {
    console.error("Error creating compliance phrase:", error)
    return NextResponse.json(
      { error: "Failed to create compliance phrase" },
      { status: 500 }
    )
  }
}


