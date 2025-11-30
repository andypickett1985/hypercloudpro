import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { generateGatewayXml, writeGatewayFile, reloadGateways, getAllGatewayStatuses } from "@/lib/freeswitch-gateway"

// GET /api/providers - List all SIP providers
export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // Only superadmins can manage providers
  if (session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const providers = await prisma.sipProvider.findMany({
      orderBy: { name: "asc" },
    })

    // Get gateway statuses from FreeSWITCH
    const statuses = await getAllGatewayStatuses()

    // Add status to each provider
    const providersWithStatus = providers.map((provider) => {
      const gatewayStatus = statuses.get(provider.name)
      return {
        ...provider,
        gatewayStatus: provider.enabled
          ? gatewayStatus?.status || "UNKNOWN"
          : "DISABLED",
        gatewayState: provider.enabled
          ? gatewayStatus?.state || "unknown"
          : "disabled",
      }
    })

    return NextResponse.json(providersWithStatus)
  } catch (error) {
    console.error("Error fetching providers:", error)
    return NextResponse.json(
      { error: "Failed to fetch providers" },
      { status: 500 }
    )
  }
}

// POST /api/providers - Create a new SIP provider
export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const body = await req.json()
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
    } = body

    if (!name) {
      return NextResponse.json(
        { error: "Provider name is required" },
        { status: 400 }
      )
    }

    if (!proxy) {
      return NextResponse.json(
        { error: "Proxy/server address is required" },
        { status: 400 }
      )
    }

    // Check for duplicate name
    const existing = await prisma.sipProvider.findUnique({
      where: { name },
    })

    if (existing) {
      return NextResponse.json(
        { error: "A provider with this name already exists" },
        { status: 409 }
      )
    }

    const provider = await prisma.sipProvider.create({
      data: {
        name,
        description: description || null,
        registerEnabled: registerEnabled ?? true,
        proxy,
        port: port || 5060,
        transport: transport || "udp",
        username: username || null,
        password: password || null,
        realm: realm || null,
        fromUser: fromUser || null,
        fromDomain: fromDomain || null,
        expireSeconds: expireSeconds || 3600,
        retrySeconds: retrySeconds || 30,
        pingSeconds: pingSeconds || null,
        callerIdInFrom: callerIdInFrom ?? false,
        cidType: cidType || "rpid",
        context: context || "public",
        channels: channels || 0,
      },
    })

    // Create FreeSWITCH gateway file
    try {
      const xml = generateGatewayXml(provider)
      await writeGatewayFile(provider.name, xml)
      await reloadGateways()
    } catch (fsError) {
      console.error("FreeSWITCH gateway creation failed:", fsError)
      // Don't fail the API call, just log the error
    }

    return NextResponse.json(provider, { status: 201 })
  } catch (error) {
    console.error("Error creating provider:", error)
    return NextResponse.json(
      { error: "Failed to create provider" },
      { status: 500 }
    )
  }
}

