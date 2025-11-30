import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET - List all call flows for tenant
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") || ""

    const where = {
      ...(session.user.role !== "superadmin" && session.user.tenantId
        ? { tenantId: session.user.tenantId }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { description: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    }

    const callFlows = await prisma.callFlow.findMany({
      where,
      include: {
        tenant: { select: { id: true, name: true, domain: true } },
        phoneNumbers: { select: { id: true, number: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(callFlows)
  } catch (error) {
    console.error("Call flows fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch call flows" }, { status: 500 })
  }
}

// POST - Create new call flow
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can create call flows
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await req.json()
    const { name, description, nodes, edges, viewport, enabled, tenantId } = body

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }

    // Determine tenant ID
    let effectiveTenantId = tenantId
    if (session.user.role !== "superadmin") {
      effectiveTenantId = session.user.tenantId
    }

    if (!effectiveTenantId) {
      return NextResponse.json({ error: "Tenant ID is required" }, { status: 400 })
    }

    const callFlow = await prisma.callFlow.create({
      data: {
        name,
        description: description || null,
        nodes: nodes || [],
        edges: edges || [],
        viewport: viewport || null,
        enabled: enabled !== false,
        tenantId: effectiveTenantId,
      },
      include: {
        tenant: { select: { id: true, name: true, domain: true } },
        phoneNumbers: { select: { id: true, number: true, name: true } },
      },
    })

    return NextResponse.json(callFlow)
  } catch (error) {
    console.error("Call flow create error:", error)
    return NextResponse.json({ error: "Failed to create call flow" }, { status: 500 })
  }
}
