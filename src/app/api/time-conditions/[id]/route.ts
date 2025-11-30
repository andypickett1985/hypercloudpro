import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/time-conditions/[id] - Get single time condition
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const timeCondition = await prisma.timeCondition.findUnique({
      where: { id },
      include: {
        periods: {
          orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        },
        holidays: {
          orderBy: { date: "asc" },
        },
        tenant: {
          select: { id: true, name: true },
        },
      },
    })

    if (!timeCondition) {
      return NextResponse.json(
        { error: "Time condition not found" },
        { status: 404 }
      )
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      timeCondition.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json(timeCondition)
  } catch (error) {
    console.error("Failed to fetch time condition:", error)
    return NextResponse.json(
      { error: "Failed to fetch time condition" },
      { status: 500 }
    )
  }
}

// PATCH /api/time-conditions/[id] - Update time condition
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()

    // Get existing time condition
    const existing = await prisma.timeCondition.findUnique({
      where: { id },
      include: { periods: true, holidays: true },
    })

    if (!existing) {
      return NextResponse.json(
        { error: "Time condition not found" },
        { status: 404 }
      )
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const {
      name,
      description,
      matchAction,
      matchDestination,
      noMatchAction,
      noMatchDestination,
      enabled,
      periods,
      holidays,
    } = body

    // Build update data
    const updateData: Record<string, unknown> = {}
    if (name !== undefined) updateData.name = name
    if (description !== undefined) updateData.description = description
    if (matchAction !== undefined) updateData.matchAction = matchAction
    if (matchDestination !== undefined) updateData.matchDestination = matchDestination
    if (noMatchAction !== undefined) updateData.noMatchAction = noMatchAction
    if (noMatchDestination !== undefined) updateData.noMatchDestination = noMatchDestination
    if (enabled !== undefined) updateData.enabled = enabled

    // Use transaction if periods or holidays are being updated
    if (periods !== undefined || holidays !== undefined) {
      const result = await prisma.$transaction(async (tx) => {
        // Delete existing periods if new ones provided
        if (periods !== undefined) {
          await tx.timeConditionPeriod.deleteMany({
            where: { timeConditionId: id },
          })
        }

        // Delete existing holidays if new ones provided
        if (holidays !== undefined) {
          await tx.timeConditionHoliday.deleteMany({
            where: { timeConditionId: id },
          })
        }

        // Update time condition
        return tx.timeCondition.update({
          where: { id },
          data: {
            ...updateData,
            periods:
              periods !== undefined
                ? {
                    create: periods.map((p: { dayOfWeek: number; startTime: string; endTime: string }) => ({
                      dayOfWeek: p.dayOfWeek,
                      startTime: p.startTime,
                      endTime: p.endTime,
                    })),
                  }
                : undefined,
            holidays:
              holidays !== undefined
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
      })

      return NextResponse.json(result)
    }

    // Simple update without periods/holidays
    const timeCondition = await prisma.timeCondition.update({
      where: { id },
      data: updateData,
      include: {
        periods: true,
        holidays: true,
      },
    })

    return NextResponse.json(timeCondition)
  } catch (error) {
    console.error("Failed to update time condition:", error)
    return NextResponse.json(
      { error: "Failed to update time condition" },
      { status: 500 }
    )
  }
}

// DELETE /api/time-conditions/[id] - Delete time condition
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    // Get existing time condition
    const existing = await prisma.timeCondition.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json(
        { error: "Time condition not found" },
        { status: 404 }
      )
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Clear references from phone numbers first
    await prisma.phoneNumber.updateMany({
      where: { timeConditionId: id },
      data: { timeConditionId: null },
    })

    // Delete the time condition (cascade deletes periods and holidays)
    await prisma.timeCondition.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to delete time condition:", error)
    return NextResponse.json(
      { error: "Failed to delete time condition" },
      { status: 500 }
    )
  }
}

