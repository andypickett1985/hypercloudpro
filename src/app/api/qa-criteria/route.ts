import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/qa-criteria - List QA criteria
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
      return NextResponse.json({ criteria: [] })
    }

    const criteria = await prisma.qACriterion.findMany({
      where: { tenantId: queryTenantId },
      orderBy: { sortOrder: "asc" },
    })

    return NextResponse.json({ criteria })
  } catch (error) {
    console.error("Error fetching QA criteria:", error)
    return NextResponse.json(
      { error: "Failed to fetch QA criteria" },
      { status: 500 }
    )
  }
}

// POST /api/qa-criteria - Create QA criterion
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
    const { name, description, weight, maxScore, sortOrder, enabled, tenantId } = body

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

    if (!name) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      )
    }

    // Get max sortOrder for this tenant
    const maxSortOrder = await prisma.qACriterion.aggregate({
      where: { tenantId: targetTenantId },
      _max: { sortOrder: true },
    })

    const criterion = await prisma.qACriterion.create({
      data: {
        name,
        description,
        weight: weight ?? 1.0,
        maxScore: maxScore ?? 5,
        sortOrder: sortOrder ?? (maxSortOrder._max.sortOrder ?? 0) + 1,
        enabled: enabled ?? true,
        tenantId: targetTenantId,
      },
    })

    return NextResponse.json(criterion, { status: 201 })
  } catch (error) {
    console.error("Error creating QA criterion:", error)
    return NextResponse.json(
      { error: "Failed to create QA criterion" },
      { status: 500 }
    )
  }
}


