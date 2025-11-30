import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/wallboard/alerts - List alerts
export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId")

    let queryTenantId: string | undefined
    if (session.user.role === "superadmin" && tenantId) {
      queryTenantId = tenantId
    } else if (session.user.tenantId) {
      queryTenantId = session.user.tenantId
    }

    if (!queryTenantId) {
      return NextResponse.json({ alerts: [] })
    }

    const alerts = await prisma.wallboardAlert.findMany({
      where: { tenantId: queryTenantId },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ alerts })
  } catch (error) {
    console.error("Error fetching alerts:", error)
    return NextResponse.json(
      { error: "Failed to fetch alerts" },
      { status: 500 }
    )
  }
}

// POST /api/wallboard/alerts - Create alert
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
    const {
      name,
      description,
      metric,
      operator,
      threshold,
      severity,
      soundEnabled,
      soundFile,
      callGroupId,
      tenantId,
    } = body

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

    if (!name || !metric || !operator || threshold === undefined) {
      return NextResponse.json(
        { error: "Name, metric, operator, and threshold are required" },
        { status: 400 }
      )
    }

    const alert = await prisma.wallboardAlert.create({
      data: {
        name,
        description,
        metric,
        operator,
        threshold,
        severity: severity || "warning",
        soundEnabled: soundEnabled ?? true,
        soundFile,
        callGroupId,
        tenantId: targetTenantId,
      },
    })

    return NextResponse.json(alert, { status: 201 })
  } catch (error) {
    console.error("Error creating alert:", error)
    return NextResponse.json(
      { error: "Failed to create alert" },
      { status: 500 }
    )
  }
}


