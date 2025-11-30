import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/db"

// GET - Get contacts settings for tenant
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        callerIdLookupEnabled: true,
      },
    })

    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    // Get contact stats
    const stats = await prisma.contact.groupBy({
      by: ["source"],
      where: { tenantId },
      _count: { id: true },
    })

    const sourceStats = {
      manual: 0,
      microsoft365: 0,
      csv: 0,
      total: 0,
    }

    for (const stat of stats) {
      sourceStats[stat.source as keyof typeof sourceStats] = stat._count.id
      sourceStats.total += stat._count.id
    }

    return NextResponse.json({
      callerIdLookupEnabled: tenant.callerIdLookupEnabled,
      stats: sourceStats,
    })
  } catch (error) {
    console.error("Settings fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 })
  }
}

// PATCH - Update contacts settings
export async function PATCH(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can update settings
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    const body = await req.json()
    const { callerIdLookupEnabled } = body

    const tenant = await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        ...(callerIdLookupEnabled !== undefined && { callerIdLookupEnabled }),
      },
      select: {
        callerIdLookupEnabled: true,
      },
    })

    return NextResponse.json(tenant)
  } catch (error) {
    console.error("Settings update error:", error)
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 })
  }
}

