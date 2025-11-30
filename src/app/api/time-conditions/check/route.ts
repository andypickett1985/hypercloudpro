import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

// GET /api/time-conditions/check - Check if a time condition is currently in hours
// This endpoint is used by FreeSWITCH to determine routing
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const timeConditionId = searchParams.get("id")
    const phoneNumber = searchParams.get("number")

    if (!timeConditionId && !phoneNumber) {
      return NextResponse.json(
        { error: "Either id or number parameter is required" },
        { status: 400 }
      )
    }

    let timeCondition

    if (timeConditionId) {
      timeCondition = await prisma.timeCondition.findUnique({
        where: { id: timeConditionId },
        include: {
          periods: true,
          holidays: true,
        },
      })
    } else if (phoneNumber) {
      // Find phone number and get its time condition
      const pn = await prisma.phoneNumber.findFirst({
        where: { number: phoneNumber },
        include: {
          timeCondition: {
            include: {
              periods: true,
              holidays: true,
            },
          },
        },
      })

      if (pn?.timeCondition) {
        timeCondition = pn.timeCondition
      }
    }

    if (!timeCondition) {
      return NextResponse.json(
        { 
          inHours: true, 
          action: "continue",
          destination: null,
          message: "No time condition found, defaulting to in-hours"
        }
      )
    }

    if (!timeCondition.enabled) {
      return NextResponse.json({
        inHours: true,
        action: "continue",
        destination: null,
        message: "Time condition disabled, defaulting to in-hours"
      })
    }

    const inHours = checkIfInHours(timeCondition)
    
    return NextResponse.json({
      inHours,
      action: inHours ? timeCondition.matchAction : timeCondition.noMatchAction,
      destination: inHours ? timeCondition.matchDestination : timeCondition.noMatchDestination,
      timeConditionId: timeCondition.id,
      timeConditionName: timeCondition.name,
    })
  } catch (error) {
    console.error("Failed to check time condition:", error)
    return NextResponse.json(
      { error: "Failed to check time condition" },
      { status: 500 }
    )
  }
}

// Helper function to check if currently in hours
function checkIfInHours(
  timeCondition: {
    periods: { dayOfWeek: number; startTime: string; endTime: string }[]
    holidays: { date: Date; recurring: boolean }[]
  }
): boolean {
  // Use UK timezone
  const now = new Date()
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

