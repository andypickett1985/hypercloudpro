import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { getGatewayStatus } from "@/lib/freeswitch-gateway"

// GET /api/providers/[id]/status - Get gateway status from FreeSWITCH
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

    if (!provider.enabled) {
      return NextResponse.json({
        status: "DISABLED",
        state: "disabled",
        callsIn: 0,
        callsOut: 0,
      })
    }

    const status = await getGatewayStatus(provider.name)

    return NextResponse.json(status)
  } catch (error) {
    console.error("Error getting provider status:", error)
    return NextResponse.json(
      { error: "Failed to get provider status" },
      { status: 500 }
    )
  }
}


