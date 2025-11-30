import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

interface CallGroupStats {
  id: string
  name: string
  extension: string
  callsWaiting: number
  callsInProgress: number
  agentsAvailable: number
  agentsTotal: number
  avgWaitTime: number
  avgTalkTime: number
  callsToday: number
  answeredToday: number
  abandonedToday: number
  abandonRate: number
  serviceLevelPercent: number
  longestWaitTime: number
}

interface AgentStats {
  extension: string
  name: string | null
  status: "available" | "busy" | "away" | "offline"
  currentCall: {
    callerNumber: string
    duration: number
    callGroup: string | null
  } | null
  callsToday: number
  avgTalkTime: number
}

interface QueuedCall {
  callerNumber: string
  callerName: string | null
  waitTime: number
  callGroupId: string
  callGroupName: string
  position: number
}

// GET /api/wallboard/stats - Get wallboard statistics
export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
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
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    // Get today's date range (UK timezone)
    const now = new Date()
    const ukNow = new Date(now.toLocaleString("en-US", { timeZone: "Europe/London" }))
    const todayStart = new Date(ukNow.getFullYear(), ukNow.getMonth(), ukNow.getDate())
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000)

    // Get call groups for this tenant
    const callGroups = await prisma.callGroup.findMany({
      where: {
        tenantId: queryTenantId,
        ...(callGroupIds.length > 0 ? { id: { in: callGroupIds } } : {}),
        enabled: true,
      },
      include: {
        members: {
          where: { enabled: true },
        },
      },
    })

    // Get extensions for this tenant
    const extensions = await prisma.extension.findMany({
      where: {
        tenantId: queryTenantId,
        enabled: true,
      },
    })

    // Get today's call records for this tenant
    const todayCalls = await prisma.callRecord.findMany({
      where: {
        tenantId: queryTenantId,
        startTime: {
          gte: todayStart,
          lt: todayEnd,
        },
      },
      orderBy: { startTime: "desc" },
    })

    // Get registration status from FreeSWITCH
    const registrations = await getFreeSwitchRegistrations()

    // Get active calls from FreeSWITCH
    const activeCalls = await getFreeSwitchActiveCalls()

    // Build call group stats
    const callGroupStats: CallGroupStats[] = callGroups.map((cg) => {
      // Get members for this call group
      const memberExtensions = cg.members
        .filter((m) => m.memberType === "extension")
        .map((m) => m.destination)

      // Count agents
      const agentsTotal = memberExtensions.length
      const agentsAvailable = memberExtensions.filter((ext) => {
        const reg = registrations.find((r) => r.user === ext)
        const busy = activeCalls.some(
          (c) => c.callerExtension === ext || c.destinationExtension === ext
        )
        return reg && !busy
      }).length

      // Filter calls for this call group (by extension range or call context)
      const cgCalls = todayCalls.filter((c) => {
        // Match calls to call group extension
        return c.destinationNumber === cg.extension ||
          memberExtensions.includes(c.destinationNumber || "") ||
          memberExtensions.includes(c.callerExtension || "")
      })

      const answeredCalls = cgCalls.filter((c) => c.answered)
      const abandonedCalls = cgCalls.filter((c) => !c.answered && c.hangupCause !== "ORIGINATOR_CANCEL")

      // Calculate averages
      const avgTalkTime = answeredCalls.length > 0
        ? answeredCalls.reduce((sum, c) => sum + c.billsec, 0) / answeredCalls.length
        : 0

      // Service level: % of calls answered within 20 seconds
      const serviceLevelCalls = answeredCalls.filter((c) => {
        if (!c.answerTime) return false
        const waitTime = (c.answerTime.getTime() - c.startTime.getTime()) / 1000
        return waitTime <= 20
      })
      const serviceLevelPercent = answeredCalls.length > 0
        ? (serviceLevelCalls.length / answeredCalls.length) * 100
        : 100

      // Current queue stats (from active calls)
      const callsInProgress = activeCalls.filter((c) =>
        memberExtensions.includes(c.callerExtension || "") ||
        memberExtensions.includes(c.destinationExtension || "")
      ).length

      // Get calls waiting in queue for this call group
      const callsWaiting = activeCalls.filter((c) =>
        c.destinationNumber === cg.extension && !c.answered
      ).length

      const longestWaitTime = 0 // Would need real-time queue data

      return {
        id: cg.id,
        name: cg.name,
        extension: cg.extension,
        callsWaiting,
        callsInProgress,
        agentsAvailable,
        agentsTotal,
        avgWaitTime: 0, // Would need real-time queue data
        avgTalkTime: Math.round(avgTalkTime),
        callsToday: cgCalls.length,
        answeredToday: answeredCalls.length,
        abandonedToday: abandonedCalls.length,
        abandonRate: cgCalls.length > 0
          ? Math.round((abandonedCalls.length / cgCalls.length) * 100)
          : 0,
        serviceLevelPercent: Math.round(serviceLevelPercent),
        longestWaitTime,
      }
    })

    // Build agent stats
    const agentStats: AgentStats[] = extensions.map((ext) => {
      const reg = registrations.find((r) => r.user === ext.extensionNumber)
      const activeCall = activeCalls.find(
        (c) => c.callerExtension === ext.extensionNumber || c.destinationExtension === ext.extensionNumber
      )

      // Get today's calls for this extension
      const extCalls = todayCalls.filter(
        (c) => c.callerExtension === ext.extensionNumber || c.destinationNumber === ext.extensionNumber
      )
      const answeredExtCalls = extCalls.filter((c) => c.answered)
      const avgTalkTime = answeredExtCalls.length > 0
        ? answeredExtCalls.reduce((sum, c) => sum + c.billsec, 0) / answeredExtCalls.length
        : 0

      let status: AgentStats["status"] = "offline"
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
              callGroup: null, // Would need to map to call group
            }
          : null,
        callsToday: answeredExtCalls.length,
        avgTalkTime: Math.round(avgTalkTime),
      }
    })

    // Build queued calls list (simplified - real implementation would use FreeSWITCH FIFO)
    const queuedCalls: QueuedCall[] = []

    // Get alerts for this tenant
    const alerts = await prisma.wallboardAlert.findMany({
      where: {
        tenantId: queryTenantId,
        enabled: true,
      },
    })

    // Check for triggered alerts
    const triggeredAlerts = alerts.filter((alert) => {
      for (const cg of callGroupStats) {
        if (alert.callGroupId && alert.callGroupId !== cg.id) continue

        let value = 0
        switch (alert.metric) {
          case "wait_time":
            value = cg.avgWaitTime
            break
          case "queue_size":
            value = cg.callsWaiting
            break
          case "abandon_rate":
            value = cg.abandonRate
            break
          case "available_agents":
            value = cg.agentsAvailable
            break
          case "calls_waiting":
            value = cg.callsWaiting
            break
        }

        let triggered = false
        switch (alert.operator) {
          case "gt":
            triggered = value > alert.threshold
            break
          case "lt":
            triggered = value < alert.threshold
            break
          case "eq":
            triggered = value === alert.threshold
            break
        }

        if (triggered) return true
      }
      return false
    })

    // Calculate hourly call volume for chart
    const hourlyVolume: { hour: string; calls: number; answered: number }[] = []
    for (let h = 0; h < 24; h++) {
      const hourStart = new Date(todayStart.getTime() + h * 60 * 60 * 1000)
      const hourEnd = new Date(hourStart.getTime() + 60 * 60 * 1000)
      const hourCalls = todayCalls.filter(
        (c) => c.startTime >= hourStart && c.startTime < hourEnd
      )
      hourlyVolume.push({
        hour: `${h.toString().padStart(2, "0")}:00`,
        calls: hourCalls.length,
        answered: hourCalls.filter((c) => c.answered).length,
      })
    }

    // Summary stats
    const summary = {
      totalCallsToday: todayCalls.length,
      totalAnswered: todayCalls.filter((c) => c.answered).length,
      totalAbandoned: todayCalls.filter((c) => !c.answered && c.hangupCause !== "ORIGINATOR_CANCEL").length,
      totalCallsWaiting: callGroupStats.reduce((sum, cg) => sum + cg.callsWaiting, 0),
      totalCallsInProgress: callGroupStats.reduce((sum, cg) => sum + cg.callsInProgress, 0),
      totalAgentsAvailable: agentStats.filter((a) => a.status === "available").length,
      totalAgents: agentStats.length,
      avgServiceLevel: callGroupStats.length > 0
        ? Math.round(callGroupStats.reduce((sum, cg) => sum + cg.serviceLevelPercent, 0) / callGroupStats.length)
        : 100,
    }

    return NextResponse.json({
      summary,
      callGroups: callGroupStats,
      agents: agentStats,
      queuedCalls,
      hourlyVolume,
      todayCalls: todayCalls.slice(0, 100).map((c) => ({
        id: c.id,
        callerIdNumber: c.callerIdNumber,
        callerIdName: c.callerIdName,
        destinationNumber: c.destinationNumber,
        direction: c.direction,
        startTime: c.startTime,
        duration: c.duration,
        billsec: c.billsec,
        answered: c.answered,
        hangupCause: c.hangupCause,
      })),
      alerts,
      triggeredAlerts,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Error fetching wallboard stats:", error)
    return NextResponse.json(
      { error: "Failed to fetch wallboard stats" },
      { status: 500 }
    )
  }
}

// Get registrations from FreeSWITCH
async function getFreeSwitchRegistrations(): Promise<
  { user: string; contact: string; status: string }[]
> {
  try {
    const { stdout } = await execAsync(
      "/usr/local/freeswitch/bin/fs_cli -x 'sofia status profile internal reg' 2>/dev/null || echo ''"
    )

    const registrations: { user: string; contact: string; status: string }[] = []
    const lines = stdout.split("\n")

    for (const line of lines) {
      // Parse registration lines - format varies but typically includes Call-ID, User, Contact
      const userMatch = line.match(/^(\d+)@/)
      if (userMatch) {
        registrations.push({
          user: userMatch[1],
          contact: line,
          status: "registered",
        })
      }
    }

    return registrations
  } catch (error) {
    console.error("Error getting FreeSWITCH registrations:", error)
    return []
  }
}

// Get active calls from FreeSWITCH
async function getFreeSwitchActiveCalls(): Promise<
  {
    uuid: string
    callerNumber: string | null
    callerExtension: string | null
    destinationNumber: string | null
    destinationExtension: string | null
    duration: number
    answered: boolean
  }[]
> {
  try {
    const { stdout } = await execAsync(
      "/usr/local/freeswitch/bin/fs_cli -x 'show calls as json' 2>/dev/null || echo '{}'"
    )

    const calls: {
      uuid: string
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
            uuid: row.uuid || "",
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
      // JSON parse error - no active calls or invalid response
    }

    return calls
  } catch (error) {
    console.error("Error getting FreeSWITCH active calls:", error)
    return []
  }
}


