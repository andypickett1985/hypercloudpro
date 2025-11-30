import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/ivr/[id] - Get single IVR menu
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { id } = await params

    const ivrMenu = await prisma.ivrMenu.findUnique({
      where: { id },
      include: {
        options: {
          orderBy: { digit: "asc" },
        },
        subMenus: {
          select: { id: true, name: true, extension: true },
        },
        parentIvr: {
          select: { id: true, name: true, extension: true },
        },
        tenant: {
          select: { id: true, name: true, domain: true },
        },
      },
    })

    if (!ivrMenu) {
      return NextResponse.json({ error: "IVR menu not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      ivrMenu.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json(ivrMenu)
  } catch (error) {
    console.error("Error fetching IVR menu:", error)
    return NextResponse.json(
      { error: "Failed to fetch IVR menu" },
      { status: 500 }
    )
  }
}

// PATCH /api/ivr/[id] - Update IVR menu
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin" && session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params
    const body = await req.json()

    const existing = await prisma.ivrMenu.findUnique({
      where: { id },
      include: { options: true },
    })

    if (!existing) {
      return NextResponse.json({ error: "IVR menu not found" }, { status: 404 })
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
      directDialEnabled,
      greetingType,
      greetingText,
      greetingFile,
      greetingVoiceId,
      timeout,
      timeoutRetries,
      timeoutAction,
      timeoutDestType,
      timeoutDestination,
      invalidRetries,
      invalidAction,
      invalidDestType,
      invalidDestination,
      parentIvrId,
      enabled,
      options,
    } = body

    // Update IVR menu
    const ivrMenu = await prisma.$transaction(async (tx) => {
      // Update main IVR menu
      const updated = await tx.ivrMenu.update({
        where: { id },
        data: {
          ...(name !== undefined && { name }),
          ...(description !== undefined && { description }),
          ...(directDialEnabled !== undefined && { directDialEnabled }),
          ...(greetingType !== undefined && { greetingType }),
          ...(greetingText !== undefined && { greetingText }),
          ...(greetingFile !== undefined && { greetingFile }),
          ...(greetingVoiceId !== undefined && { greetingVoiceId }),
          ...(timeout !== undefined && { timeout }),
          ...(timeoutRetries !== undefined && { timeoutRetries }),
          ...(timeoutAction !== undefined && { timeoutAction }),
          ...(timeoutDestType !== undefined && { timeoutDestType }),
          ...(timeoutDestination !== undefined && { timeoutDestination }),
          ...(invalidRetries !== undefined && { invalidRetries }),
          ...(invalidAction !== undefined && { invalidAction }),
          ...(invalidDestType !== undefined && { invalidDestType }),
          ...(invalidDestination !== undefined && { invalidDestination }),
          ...(parentIvrId !== undefined && { parentIvrId }),
          ...(enabled !== undefined && { enabled }),
        },
      })

      // Update options if provided
      if (options !== undefined) {
        // Delete existing options
        await tx.ivrOption.deleteMany({
          where: { ivrMenuId: id },
        })

        // Create new options
        if (options && options.length > 0) {
          await tx.ivrOption.createMany({
            data: options.map(
              (opt: {
                digit: string
                label?: string
                destType: string
                destination?: string
                enabled?: boolean
              }) => ({
                ivrMenuId: id,
                digit: opt.digit,
                label: opt.label,
                destType: opt.destType,
                destination: opt.destination,
                enabled: opt.enabled ?? true,
              })
            ),
          })
        }
      }

      return updated
    })

    // Fetch updated menu with relations
    const result = await prisma.ivrMenu.findUnique({
      where: { id },
      include: {
        options: {
          orderBy: { digit: "asc" },
        },
      },
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error("Error updating IVR menu:", error)
    return NextResponse.json(
      { error: "Failed to update IVR menu" },
      { status: 500 }
    )
  }
}

// DELETE /api/ivr/[id] - Delete IVR menu
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin" && session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params

    const existing = await prisma.ivrMenu.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "IVR menu not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if this IVR is a parent to other IVRs
    const childMenus = await prisma.ivrMenu.count({
      where: { parentIvrId: id },
    })

    if (childMenus > 0) {
      return NextResponse.json(
        { error: "Cannot delete IVR menu with sub-menus. Delete sub-menus first." },
        { status: 400 }
      )
    }

    // Delete IVR menu (options will be cascade deleted)
    await prisma.ivrMenu.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting IVR menu:", error)
    return NextResponse.json(
      { error: "Failed to delete IVR menu" },
      { status: 500 }
    )
  }
}


