import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { generateGatewayXml, writeGatewayFile, deleteGatewayFile, reloadGateways } from "@/lib/freeswitch-gateway"

// GET /api/providers/[id] - Get a single provider
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params

    const provider = await prisma.sipProvider.findUnique({
      where: { id },
    })

    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 })
    }

    return NextResponse.json(provider)
  } catch (error) {
    console.error("Error fetching provider:", error)
    return NextResponse.json(
      { error: "Failed to fetch provider" },
      { status: 500 }
    )
  }
}

// PATCH /api/providers/[id] - Update a provider
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params
    const body = await req.json()

    // Check if provider exists
    const existing = await prisma.sipProvider.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 })
    }

    // Check for duplicate name if name is being changed
    if (body.name && body.name !== existing.name) {
      const duplicate = await prisma.sipProvider.findUnique({
        where: { name: body.name },
      })
      if (duplicate) {
        return NextResponse.json(
          { error: "A provider with this name already exists" },
          { status: 409 }
        )
      }
    }

    const {
      name,
      description,
      registerEnabled,
      proxy,
      port,
      transport,
      username,
      password,
      realm,
      fromUser,
      fromDomain,
      expireSeconds,
      retrySeconds,
      pingSeconds,
      callerIdInFrom,
      cidType,
      context,
      channels,
      enabled,
    } = body

    const provider = await prisma.sipProvider.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(registerEnabled !== undefined && { registerEnabled }),
        ...(proxy !== undefined && { proxy }),
        ...(port !== undefined && { port }),
        ...(transport !== undefined && { transport }),
        ...(username !== undefined && { username }),
        ...(password !== undefined && { password }),
        ...(realm !== undefined && { realm }),
        ...(fromUser !== undefined && { fromUser }),
        ...(fromDomain !== undefined && { fromDomain }),
        ...(expireSeconds !== undefined && { expireSeconds }),
        ...(retrySeconds !== undefined && { retrySeconds }),
        ...(pingSeconds !== undefined && { pingSeconds }),
        ...(callerIdInFrom !== undefined && { callerIdInFrom }),
        ...(cidType !== undefined && { cidType }),
        ...(context !== undefined && { context }),
        ...(channels !== undefined && { channels }),
        ...(enabled !== undefined && { enabled }),
      },
    })

    // Update FreeSWITCH gateway configuration
    try {
      // If name changed, delete old gateway file
      if (name && name !== existing.name) {
        await deleteGatewayFile(existing.name)
      }

      if (provider.enabled) {
        const xml = generateGatewayXml(provider)
        await writeGatewayFile(provider.name, xml)
      } else {
        await deleteGatewayFile(provider.name)
      }

      // Reload gateways in FreeSWITCH
      await reloadGateways()
    } catch (fsError) {
      console.error("FreeSWITCH gateway update failed:", fsError)
      // Don't fail the API call, just log the error
    }

    return NextResponse.json(provider)
  } catch (error) {
    console.error("Error updating provider:", error)
    return NextResponse.json(
      { error: "Failed to update provider" },
      { status: 500 }
    )
  }
}

// DELETE /api/providers/[id] - Delete a provider
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params

    const existing = await prisma.sipProvider.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 })
    }

    // Delete from database
    await prisma.sipProvider.delete({
      where: { id },
    })

    // Delete FreeSWITCH gateway file
    try {
      await deleteGatewayFile(existing.name)
      await reloadGateways()
    } catch (fsError) {
      console.error("FreeSWITCH gateway deletion failed:", fsError)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting provider:", error)
    return NextResponse.json(
      { error: "Failed to delete provider" },
      { status: 500 }
    )
  }
}


