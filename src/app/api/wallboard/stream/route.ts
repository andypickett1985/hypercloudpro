import { NextRequest } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

// Server-Sent Events endpoint for real-time wallboard updates
export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return new Response("Unauthorized", { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const tenantId = searchParams.get("tenantId")
  const callGroupIds = searchParams.get("callGroupIds")?.split(",").filter(Boolean) || []

  // Determine tenant
  let queryTenantId: string | undefined
  if (session.user.role === "superadmin" && tenantId) {
    queryTenantId = tenantId
  } else if (session.user.tenantId) {
    queryTenantId = session.user.tenantId
  }

  if (!queryTenantId) {
    return new Response("Tenant ID required", { status: 400 })
  }

  // Create readable stream for SSE
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()

      // Send initial data
      const sendData = async () => {
        try {
          const data = await fetchWallboardData(queryTenantId!, callGroupIds)
          const message = `data: ${JSON.stringify(data)}\n\n`
          controller.enqueue(encoder.encode(message))
        } catch (error) {
          console.error("Error sending SSE data:", error)
          const errorMessage = `data: ${JSON.stringify({ error: "Failed to fetch data" })}\n\n`
          controller.enqueue(encoder.encode(errorMessage))
        }
      }

      // Send initial data
      await sendData()

      // Set up interval to send updates every 3 seconds
      const interval = setInterval(async () => {
        try {
          await sendData()
        } catch {
          // Connection might be closed
          clearInterval(interval)
        }
      }, 3000)

      // Clean up on close
      req.signal.addEventListener("abort", () => {
        clearInterval(interval)
        controller.close()
      })
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  })
}

async function fetchWallboardData(tenantId: string, callGroupIds: string[]) {
  // Get today's date range (UK timezone)
  const now = new Date()
  const ukNow = new Date(now.toLocaleString("en-US", { timeZone: "Europe/London" }))
  const todayStart = new Date(ukNow.getFullYear(), ukNow.getMonth(), ukNow.getDate())
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000)

  // Get call groups
  const callGroups = await prisma.callGroup.findMany({
    where: {
      tenantId,
      ...(callGroupIds.length > 0 ? { id: { in: callGroupIds } } : {}),
      enabled: true,
    },
    include: {
      members: { where: { enabled: true } },
    },
  })

  // Get extensions
  const extensions = await prisma.extension.findMany({
    where: { tenantId, enabled: true },
  })

  // Get today's calls (last 100)
  const todayCalls = await prisma.callRecord.findMany({
    where: {
      tenantId,
      startTime: { gte: todayStart, lt: todayEnd },
    },
    orderBy: { startTime: "desc" },
    take: 100,
  })

  // Get FreeSWITCH data
  const registrations = await getRegistrations()
  const activeCalls = await getActiveCalls()

  // Build call group stats
  const callGroupStats = callGroups.map((cg) => {
    const memberExtensions = cg.members
      .filter((m) => m.memberType === "extension")
      .map((m) => m.destination)

    const agentsTotal = memberExtensions.length
    const agentsAvailable = memberExtensions.filter((ext) => {
      const reg = registrations.find((r) => r.user === ext)
      const busy = activeCalls.some(
        (c) => c.callerExtension === ext || c.destinationExtension === ext
      )
      return reg && !busy
    }).length

    const cgCalls = todayCalls.filter(
      (c) =>
        c.destinationNumber === cg.extension ||
        memberExtensions.includes(c.destinationNumber || "") ||
        memberExtensions.includes(c.callerExtension || "")
    )

    const answeredCalls = cgCalls.filter((c) => c.answered)
    const abandonedCalls = cgCalls.filter(
      (c) => !c.answered && c.hangupCause !== "ORIGINATOR_CANCEL"
    )

    const avgTalkTime =
      answeredCalls.length > 0
        ? answeredCalls.reduce((sum, c) => sum + c.billsec, 0) / answeredCalls.length
        : 0

    const callsInProgress = activeCalls.filter(
      (c) =>
        memberExtensions.includes(c.callerExtension || "") ||
        memberExtensions.includes(c.destinationExtension || "")
    ).length

    const callsWaiting = activeCalls.filter(
      (c) => c.destinationNumber === cg.extension && !c.answered
    ).length

    return {
      id: cg.id,
      name: cg.name,
      extension: cg.extension,
      callsWaiting,
      callsInProgress,
      agentsAvailable,
      agentsTotal,
      avgTalkTime: Math.round(avgTalkTime),
      callsToday: cgCalls.length,
      answeredToday: answeredCalls.length,
      abandonedToday: abandonedCalls.length,
      abandonRate:
        cgCalls.length > 0
          ? Math.round((abandonedCalls.length / cgCalls.length) * 100)
          : 0,
    }
  })

  // Build agent stats
  const agentStats = extensions.map((ext) => {
    const reg = registrations.find((r) => r.user === ext.extensionNumber)
    const activeCall = activeCalls.find(
      (c) =>
        c.callerExtension === ext.extensionNumber ||
        c.destinationExtension === ext.extensionNumber
    )

    const extCalls = todayCalls.filter(
      (c) =>
        c.callerExtension === ext.extensionNumber ||
        c.destinationNumber === ext.extensionNumber
    )
    const answeredExtCalls = extCalls.filter((c) => c.answered)

    let status: "available" | "busy" | "away" | "offline" = "offline"
    if (reg) {
      if (activeCall) {
        status = "busy"
      } else if (ext.dndEnabled) {
        status = "away"
      } else {
        status = "available"
      }
    }

    return {
      extension: ext.extensionNumber,
      name: ext.name,
      status,
      currentCall: activeCall
        ? {
            callerNumber: activeCall.callerNumber || "Unknown",
            duration: activeCall.duration || 0,
          }
        : null,
      callsToday: answeredExtCalls.length,
    }
  })

  // Summary
  const summary = {
    totalCallsToday: todayCalls.length,
    totalAnswered: todayCalls.filter((c) => c.answered).length,
    totalAbandoned: todayCalls.filter(
      (c) => !c.answered && c.hangupCause !== "ORIGINATOR_CANCEL"
    ).length,
    totalCallsWaiting: callGroupStats.reduce((sum, cg) => sum + cg.callsWaiting, 0),
    totalCallsInProgress: callGroupStats.reduce(
      (sum, cg) => sum + cg.callsInProgress,
      0
    ),
    totalAgentsAvailable: agentStats.filter((a) => a.status === "available").length,
    totalAgents: agentStats.length,
  }

  return {
    summary,
    callGroups: callGroupStats,
    agents: agentStats,
    timestamp: new Date().toISOString(),
  }
}

async function getRegistrations() {
  try {
    const { stdout } = await execAsync(
      "/usr/local/freeswitch/bin/fs_cli -x 'sofia status profile internal reg' 2>/dev/null || echo ''"
    )
    const registrations: { user: string }[] = []
    const lines = stdout.split("\n")
    for (const line of lines) {
      const userMatch = line.match(/^(\d+)@/)
      if (userMatch) {
        registrations.push({ user: userMatch[1] })
      }
    }
    return registrations
  } catch {
    return []
  }
}

async function getActiveCalls() {
  try {
    const { stdout } = await execAsync(
      "/usr/local/freeswitch/bin/fs_cli -x 'show calls as json' 2>/dev/null || echo '{}'"
    )
    const calls: {
      callerNumber: string | null
      callerExtension: string | null
      destinationNumber: string | null
      destinationExtension: string | null
      duration: number
      answered: boolean
    }[] = []
    try {
      const data = JSON.parse(stdout)
      if (data.rows && Array.isArray(data.rows)) {
        for (const row of data.rows) {
          calls.push({
            callerNumber: row.cid_num || null,
            callerExtension: row.cid_num || null,
            destinationNumber: row.dest || null,
            destinationExtension: row.dest || null,
            duration: parseInt(row.callstate_sec || "0"),
            answered: row.callstate === "ACTIVE",
          })
        }
      }
    } catch {
      // JSON parse error
    }
    return calls
  } catch {
    return []
  }
}


