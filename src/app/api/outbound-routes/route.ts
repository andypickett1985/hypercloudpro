import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/outbound-routes - List outbound routes for a tenant
export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId")

    // Determine which tenant to query
    let queryTenantId: string | undefined
    
    if (session.user.role === "superadmin") {
      queryTenantId = tenantId || undefined
    } else {
      queryTenantId = session.user.tenantId || undefined
    }

    if (!queryTenantId) {
      return NextResponse.json([])
    }

    const routes = await prisma.outboundRoute.findMany({
      where: { tenantId: queryTenantId },
      include: {
        provider: {
          select: { id: true, name: true, description: true },
        },
        failoverProvider: {
          select: { id: true, name: true, description: true },
        },
      },
      orderBy: { priority: "asc" },
    })

    return NextResponse.json(routes)
  } catch (error) {
    console.error("Error fetching outbound routes:", error)
    return NextResponse.json(
      { error: "Failed to fetch outbound routes" },
      { status: 500 }
    )
  }
}

// POST /api/outbound-routes - Create a new outbound route
export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    const {
      name,
      pattern,
      priority,
      providerId,
      failoverProviderId,
      tenantId: requestTenantId,
    } = body

    if (!name || !pattern || !providerId) {
      return NextResponse.json(
        { error: "Name, pattern, and provider are required" },
        { status: 400 }
      )
    }

    // Determine tenant
    let tenantId: string
    if (session.user.role === "superadmin" && requestTenantId) {
      tenantId = requestTenantId
    } else if (session.user.tenantId) {
      tenantId = session.user.tenantId
    } else {
      return NextResponse.json(
        { error: "Tenant is required" },
        { status: 400 }
      )
    }

    // Validate the regex pattern
    try {
      new RegExp(pattern)
    } catch (e) {
      return NextResponse.json(
        { error: "Invalid regex pattern" },
        { status: 400 }
      )
    }

    const route = await prisma.outboundRoute.create({
      data: {
        name,
        pattern,
        priority: priority ?? 0,
        providerId,
        failoverProviderId: failoverProviderId || null,
        tenantId,
      },
      include: {
        provider: {
          select: { id: true, name: true, description: true },
        },
        failoverProvider: {
          select: { id: true, name: true, description: true },
        },
      },
    })

    return NextResponse.json(route, { status: 201 })
  } catch (error) {
    console.error("Error creating outbound route:", error)
    return NextResponse.json(
      { error: "Failed to create outbound route" },
      { status: 500 }
    )
  }
}


