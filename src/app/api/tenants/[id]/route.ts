import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/tenants/[id] - Get a single tenant with outbound settings
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  const { id } = await params

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // Superadmins can view any tenant, others can only view their own
  if (session.user.role !== "superadmin" && session.user.tenantId !== id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id },
      include: {
        outboundProvider: {
          select: { id: true, name: true, description: true },
        },
        failoverProvider: {
          select: { id: true, name: true, description: true },
        },
        outboundRoutes: {
          include: {
            provider: { select: { id: true, name: true } },
            failoverProvider: { select: { id: true, name: true } },
          },
          orderBy: { priority: "asc" },
        },
      },
    })

    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    return NextResponse.json(tenant)
  } catch (error) {
    console.error("Error fetching tenant:", error)
    return NextResponse.json({ error: "Failed to fetch tenant" }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  const { id } = await params

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // Superadmins can update any tenant, admins can only update outbound settings for their own tenant
  const isSuperadmin = session.user.role === "superadmin"
  const isOwnTenant = session.user.tenantId === id
  
  if (!isSuperadmin && !isOwnTenant) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const body = await req.json()
  const { name, domain, enabled, outboundProviderId, failoverProviderId } = body

  try {
    // Build update data based on permissions
    const updateData: Record<string, unknown> = {}
    
    // Only superadmins can change name, domain, enabled
    if (isSuperadmin) {
      if (name !== undefined) updateData.name = name
      if (domain !== undefined) updateData.domain = domain
      if (enabled !== undefined) updateData.enabled = enabled
    }
    
    // Both superadmin and tenant admins can update outbound settings
    if (outboundProviderId !== undefined) {
      updateData.outboundProviderId = outboundProviderId || null
    }
    if (failoverProviderId !== undefined) {
      updateData.failoverProviderId = failoverProviderId || null
    }

    const tenant = await prisma.tenant.update({
      where: { id },
      data: updateData,
      include: {
        outboundProvider: {
          select: { id: true, name: true, description: true },
        },
        failoverProvider: {
          select: { id: true, name: true, description: true },
        },
      },
    })

    return NextResponse.json(tenant)
  } catch (error) {
    console.error("Error updating tenant:", error)
    return NextResponse.json({ error: "Failed to update tenant" }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  const { id } = await params

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  await prisma.tenant.delete({ where: { id } })

  return NextResponse.json({ success: true })
}

