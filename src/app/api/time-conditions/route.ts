import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/time-conditions - List time conditions
export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const tenantId = searchParams.get("tenantId")

    // Determine tenant filter
    let tenantFilter: string | undefined
    if (session.user.role === "superadmin") {
      tenantFilter = tenantId || undefined
    } else {
      tenantFilter = session.user.tenantId || undefined
    }

    if (!tenantFilter) {
      return NextResponse.json([])
    }

    const timeConditions = await prisma.timeCondition.findMany({
      where: { tenantId: tenantFilter },
      include: {
        periods: {
          orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        },
        holidays: {
          orderBy: { date: "asc" },
        },
        _count: {
          select: { phoneNumbers: true },
        },
      },
      orderBy: { name: "asc" },
    })

    // Add current status to each time condition
    const now = new Date()
    const timeConditionsWithStatus = timeConditions.map((tc) => ({
      ...tc,
      currentlyInHours: checkIfInHours(tc, now),
    }))

    return NextResponse.json(timeConditionsWithStatus)
  } catch (error) {
    console.error("Failed to fetch time conditions:", error)
    return NextResponse.json(
      { error: "Failed to fetch time conditions" },
      { status: 500 }
    )
  }
}

// POST /api/time-conditions - Create time condition
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const {
      name,
      description,
      matchAction,
      matchDestination,
      noMatchAction,
      noMatchDestination,
      periods,
      holidays,
      tenantId: requestTenantId,
    } = body

    if (!name) {
      return NextResponse.json(
        { error: "Name is required" },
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

    const timeCondition = await prisma.timeCondition.create({
      data: {
        name,
        description: description || null,
        matchAction: matchAction || "continue",
        matchDestination: matchDestination || null,
        noMatchAction: noMatchAction || "continue",
        noMatchDestination: noMatchDestination || null,
        tenantId,
        periods: periods
          ? {
              create: periods.map((p: { dayOfWeek: number; startTime: string; endTime: string }) => ({
                dayOfWeek: p.dayOfWeek,
                startTime: p.startTime,
                endTime: p.endTime,
              })),
            }
          : undefined,
        holidays: holidays
          ? {
              create: holidays.map((h: { name: string; date: string; recurring: boolean }) => ({
                name: h.name,
                date: new Date(h.date),
                recurring: h.recurring || false,
              })),
            }
          : undefined,
      },
      include: {
        periods: true,
        holidays: true,
      },
    })

    return NextResponse.json(timeCondition, { status: 201 })
  } catch (error) {
    console.error("Failed to create time condition:", error)
    return NextResponse.json(
      { error: "Failed to create time condition" },
      { status: 500 }
    )
  }
}

// Helper function to check if currently in hours
function checkIfInHours(
  timeCondition: {
    periods: { dayOfWeek: number; startTime: string; endTime: string }[]
    holidays: { date: Date; recurring: boolean }[]
  },
  now: Date
): boolean {
  // Use UK timezone
  const ukTime = new Date(now.toLocaleString("en-US", { timeZone: "Europe/London" }))
  const currentDay = ukTime.getDay()
  const currentTime = `${ukTime.getHours().toString().padStart(2, "0")}:${ukTime.getMinutes().toString().padStart(2, "0")}`

  // Check if today is a holiday
  const today = new Date(ukTime.getFullYear(), ukTime.getMonth(), ukTime.getDate())
  
  for (const holiday of timeCondition.holidays) {
    const holidayDate = new Date(holiday.date)
    
    if (holiday.recurring) {
      // For recurring holidays, only compare month and day
      if (
        holidayDate.getMonth() === today.getMonth() &&
        holidayDate.getDate() === today.getDate()
      ) {
        return false // Holiday = out of hours
      }
    } else {
      // For non-recurring, compare full date
      if (
        holidayDate.getFullYear() === today.getFullYear() &&
        holidayDate.getMonth() === today.getMonth() &&
        holidayDate.getDate() === today.getDate()
      ) {
        return false // Holiday = out of hours
      }
    }
  }

  // Check if current time falls within any period for today
  for (const period of timeCondition.periods) {
    if (period.dayOfWeek === currentDay) {
      if (currentTime >= period.startTime && currentTime <= period.endTime) {
        return true
      }
    }
  }

  return false
}

