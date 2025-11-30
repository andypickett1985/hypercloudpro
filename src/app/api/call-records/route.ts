import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(req.url)
    
    // Pagination
    const page = parseInt(searchParams.get("page") || "1", 10)
    const limit = parseInt(searchParams.get("limit") || "50", 10)
    const skip = (page - 1) * limit

    // Filters
    const tenantId = searchParams.get("tenantId")
    const direction = searchParams.get("direction")
    const status = searchParams.get("status") // answered, missed, all
    const search = searchParams.get("search") // search in caller/destination
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    // Build where clause
    const where: Record<string, unknown> = {}

    // Tenant filtering
    if (session.user.role === "superadmin") {
      // Superadmin can filter by tenant
      if (tenantId && tenantId !== "all") {
        where.tenantId = tenantId
      }
    } else {
      // Regular users can only see their tenant's calls
      where.tenantId = session.user.tenantId
    }

    // Direction filter
    if (direction && direction !== "all") {
      where.direction = direction
    }

    // Status filter
    if (status === "answered") {
      where.answered = true
    } else if (status === "missed") {
      where.answered = false
    }

    // Search filter (caller ID or destination)
    if (search) {
      where.OR = [
        { callerIdNumber: { contains: search, mode: "insensitive" } },
        { callerIdName: { contains: search, mode: "insensitive" } },
        { destinationNumber: { contains: search, mode: "insensitive" } },
      ]
    }

    // Date range filter
    if (startDate || endDate) {
      where.startTime = {}
      if (startDate) {
        (where.startTime as Record<string, Date>).gte = new Date(startDate)
      }
      if (endDate) {
        // Add one day to include the end date fully
        const end = new Date(endDate)
        end.setDate(end.getDate() + 1)
        ;(where.startTime as Record<string, Date>).lt = end
      }
    }

    // Get total count for pagination
    const total = await prisma.callRecord.count({ where })

    // Get call records
    const callRecords = await prisma.callRecord.findMany({
      where,
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { startTime: "desc" },
      skip,
      take: limit,
    })

    // Calculate stats
    const stats = await prisma.callRecord.aggregate({
      where,
      _count: true,
      _sum: {
        duration: true,
        billsec: true,
      },
    })

    const answeredCount = await prisma.callRecord.count({
      where: { ...where, answered: true },
    })

    const missedCount = await prisma.callRecord.count({
      where: { ...where, answered: false },
    })

    return NextResponse.json({
      callRecords,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats: {
        total: stats._count,
        answered: answeredCount,
        missed: missedCount,
        totalDuration: stats._sum.duration || 0,
        totalBillsec: stats._sum.billsec || 0,
      },
    })
  } catch (error) {
    console.error("Error fetching call records:", error)
    return NextResponse.json(
      { error: "Failed to fetch call records" },
      { status: 500 }
    )
  }
}

// Delete call record (superadmin only)
export async function DELETE(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 })
    }

    await prisma.callRecord.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting call record:", error)
    return NextResponse.json(
      { error: "Failed to delete call record" },
      { status: 500 }
    )
  }
}


