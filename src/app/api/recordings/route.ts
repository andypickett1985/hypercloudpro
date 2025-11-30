import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/recordings - List recordings with filters
export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId")
    const reviewStatus = searchParams.get("reviewStatus")
    const sentiment = searchParams.get("sentiment")
    const extensionNumber = searchParams.get("extensionNumber")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const minDuration = searchParams.get("minDuration")
    const maxDuration = searchParams.get("maxDuration")
    const search = searchParams.get("search")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")

    // Determine tenant filter
    let queryTenantId: string | undefined
    if (session.user.role === "superadmin" && tenantId) {
      queryTenantId = tenantId
    } else if (session.user.tenantId) {
      queryTenantId = session.user.tenantId
    }

    if (!queryTenantId) {
      return NextResponse.json({ recordings: [], total: 0, stats: {} })
    }

    // Build where clause
    const where: Record<string, unknown> = {
      tenantId: queryTenantId,
    }

    if (reviewStatus && reviewStatus !== "all") {
      where.reviewStatus = reviewStatus
    }

    if (sentiment && sentiment !== "all") {
      where.sentiment = sentiment
    }

    if (extensionNumber) {
      where.extensionNumber = extensionNumber
    }

    if (startDate || endDate) {
      where.callTime = {}
      if (startDate) {
        (where.callTime as Record<string, Date>).gte = new Date(startDate)
      }
      if (endDate) {
        (where.callTime as Record<string, Date>).lte = new Date(endDate)
      }
    }

    if (minDuration || maxDuration) {
      where.duration = {}
      if (minDuration) {
        (where.duration as Record<string, number>).gte = parseInt(minDuration)
      }
      if (maxDuration) {
        (where.duration as Record<string, number>).lte = parseInt(maxDuration)
      }
    }

    if (search) {
      where.OR = [
        { extensionNumber: { contains: search, mode: "insensitive" } },
        { extensionName: { contains: search, mode: "insensitive" } },
        { callerIdNumber: { contains: search, mode: "insensitive" } },
        { callerIdName: { contains: search, mode: "insensitive" } },
        { summary: { contains: search, mode: "insensitive" } },
      ]
    }

    // Get recordings
    const [recordings, total] = await Promise.all([
      prisma.callRecording.findMany({
        where,
        orderBy: { callTime: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          callRecord: {
            select: {
              uuid: true,
              direction: true,
              answered: true,
            },
          },
        },
      }),
      prisma.callRecording.count({ where }),
    ])

    // Get stats
    const stats = await prisma.callRecording.groupBy({
      by: ["reviewStatus"],
      where: { tenantId: queryTenantId },
      _count: true,
    })

    const sentimentStats = await prisma.callRecording.groupBy({
      by: ["sentiment"],
      where: { 
        tenantId: queryTenantId,
        sentiment: { not: null },
      },
      _count: true,
      _avg: { sentimentScore: true },
    })

    const avgCompliance = await prisma.callRecording.aggregate({
      where: { 
        tenantId: queryTenantId,
        complianceScore: { not: null },
      },
      _avg: { complianceScore: true },
    })

    return NextResponse.json({
      recordings,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      stats: {
        byReviewStatus: stats.reduce((acc, s) => {
          acc[s.reviewStatus] = s._count
          return acc
        }, {} as Record<string, number>),
        bySentiment: sentimentStats.reduce((acc, s) => {
          if (s.sentiment) {
            acc[s.sentiment] = { count: s._count, avgScore: s._avg.sentimentScore }
          }
          return acc
        }, {} as Record<string, { count: number; avgScore: number | null }>),
        avgComplianceScore: avgCompliance._avg.complianceScore,
      },
    })
  } catch (error) {
    console.error("Error fetching recordings:", error)
    return NextResponse.json(
      { error: "Failed to fetch recordings" },
      { status: 500 }
    )
  }
}

// POST /api/recordings - Create a recording entry (called when a new recording is detected)
export async function POST(req: NextRequest) {
  const session = await auth()

  // Allow both authenticated users and internal calls (from CDR webhook)
  const authHeader = req.headers.get("authorization")
  const isInternalCall = authHeader === `Bearer ${process.env.INTERNAL_API_KEY}`

  if (!session && !isInternalCall) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    const {
      callRecordId,
      filePath,
      duration,
      fileSize,
      extensionNumber,
      extensionName,
      callerIdNumber,
      callerIdName,
      destinationNumber,
      direction,
      callTime,
      tenantId,
    } = body

    if (!filePath || !tenantId) {
      return NextResponse.json(
        { error: "filePath and tenantId are required" },
        { status: 400 }
      )
    }

    const recording = await prisma.callRecording.create({
      data: {
        callRecordId,
        filePath,
        duration: duration || 0,
        fileSize,
        extensionNumber,
        extensionName,
        callerIdNumber,
        callerIdName,
        destinationNumber,
        direction,
        callTime: callTime ? new Date(callTime) : new Date(),
        tenantId,
        transcriptionStatus: "pending",
        reviewStatus: "unreviewed",
      },
    })

    return NextResponse.json(recording, { status: 201 })
  } catch (error) {
    console.error("Error creating recording:", error)
    return NextResponse.json(
      { error: "Failed to create recording" },
      { status: 500 }
    )
  }
}


