"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useSession } from "next-auth/react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
  PhoneIncoming,
  PhoneOff,
  Users,
  Clock,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Phone,
  Headphones,
  RefreshCw,
  Monitor,
  Volume2,
} from "lucide-react"
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts"

interface Tenant {
  id: string
  name: string
}

interface CallGroup {
  id: string
  name: string
  extension: string
  callsWaiting: number
  callsInProgress: number
  agentsAvailable: number
  agentsTotal: number
  avgTalkTime: number
  callsToday: number
  answeredToday: number
  abandonedToday: number
  abandonRate: number
}

interface Agent {
  extension: string
  name: string | null
  status: "available" | "busy" | "away" | "offline"
  currentCall: {
    callerNumber: string
    duration: number
  } | null
  callsToday: number
}

interface WallboardData {
  summary: {
    totalCallsToday: number
    totalAnswered: number
    totalAbandoned: number
    totalCallsWaiting: number
    totalCallsInProgress: number
    totalAgentsAvailable: number
    totalAgents: number
    avgServiceLevel: number
  }
  callGroups: CallGroup[]
  agents: Agent[]
  hourlyVolume: { hour: string; calls: number; answered: number }[]
  timestamp: string
}

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"]

const agentStatusColors = {
  available: "bg-green-500",
  busy: "bg-red-500",
  away: "bg-yellow-500",
  offline: "bg-gray-400",
}

export default function WallboardPage() {
  const { data: session } = useSession()
  const [data, setData] = useState<WallboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [selectedTenant, setSelectedTenant] = useState<string>("")
  const [callGroups, setCallGroups] = useState<{ id: string; name: string }[]>([])
  const [selectedCallGroups, setSelectedCallGroups] = useState<string[]>([])
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const eventSourceRef = useRef<EventSource | null>(null)

  // Fetch tenants for superadmin
  useEffect(() => {
    if (session?.user?.role === "superadmin") {
      fetch("/api/tenants")
        .then((res) => res.json())
        .then((data) => {
          setTenants(data.tenants || [])
          if (data.tenants?.length > 0 && !selectedTenant) {
            setSelectedTenant(data.tenants[0].id)
          }
        })
    } else if (session?.user?.tenantId) {
      setSelectedTenant(session.user.tenantId)
    }
  }, [session, selectedTenant])

  // Fetch call groups when tenant changes
  useEffect(() => {
    if (!selectedTenant) return

    fetch(`/api/call-groups?tenantId=${selectedTenant}`)
      .then((res) => res.json())
      .then((data) => {
        setCallGroups(
          (data.callGroups || []).map((cg: CallGroup) => ({
            id: cg.id,
            name: cg.name,
          }))
        )
      })
  }, [selectedTenant])

  // SSE connection for real-time updates
  const connectSSE = useCallback(() => {
    if (!selectedTenant || !autoRefresh) return

    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }

    const params = new URLSearchParams()
    params.set("tenantId", selectedTenant)
    if (selectedCallGroups.length > 0) {
      params.set("callGroupIds", selectedCallGroups.join(","))
    }

    const eventSource = new EventSource(`/api/wallboard/stream?${params.toString()}`)
    eventSourceRef.current = eventSource

    eventSource.onmessage = (event) => {
      try {
        const newData = JSON.parse(event.data)
        if (!newData.error) {
          setData(newData)
          setLastUpdate(new Date())
          setLoading(false)
        }
      } catch (err) {
        console.error("Error parsing SSE data:", err)
      }
    }

    eventSource.onerror = () => {
      eventSource.close()
      // Retry connection after 5 seconds
      setTimeout(connectSSE, 5000)
    }

    return () => {
      eventSource.close()
    }
  }, [selectedTenant, selectedCallGroups, autoRefresh])

  useEffect(() => {
    const cleanup = connectSSE()
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
      }
      cleanup?.()
    }
  }, [connectSSE])

  // Manual refresh
  const handleRefresh = () => {
    setLoading(true)
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }
    connectSSE()
  }

  // Format duration
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  // Calculate pie chart data
  const pieData = data?.summary
    ? [
        { name: "Answered", value: data.summary.totalAnswered },
        { name: "Abandoned", value: data.summary.totalAbandoned },
        {
          name: "Missed",
          value:
            data.summary.totalCallsToday -
            data.summary.totalAnswered -
            data.summary.totalAbandoned,
        },
      ]
    : []

  return (
    <div className="p-6 space-y-6 bg-gray-50 dark:bg-gray-900 min-h-screen">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Monitor className="h-8 w-8 text-blue-500" />
            Live Wallboard
          </h1>
          <p className="text-muted-foreground">
            Real-time call center monitoring dashboard
          </p>
        </div>

        <div className="flex items-center gap-4">
          {/* Tenant selector for superadmin */}
          {session?.user?.role === "superadmin" && tenants.length > 0 && (
            <Select value={selectedTenant} onValueChange={setSelectedTenant}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select tenant" />
              </SelectTrigger>
              <SelectContent>
                {tenants.map((tenant) => (
                  <SelectItem key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Call group filter */}
          {callGroups.length > 0 && (
            <Select
              value={selectedCallGroups.join(",")}
              onValueChange={(value) =>
                setSelectedCallGroups(value ? value.split(",") : [])
              }
            >
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All call groups" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All call groups</SelectItem>
                {callGroups.map((cg) => (
                  <SelectItem key={cg.id} value={cg.id}>
                    {cg.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Auto-refresh toggle */}
          <Button
            variant={autoRefresh ? "default" : "outline"}
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${autoRefresh ? "animate-spin" : ""}`} />
            {autoRefresh ? "Live" : "Paused"}
          </Button>

          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Last update indicator */}
      {lastUpdate && (
        <div className="text-sm text-muted-foreground">
          Last updated: {lastUpdate.toLocaleTimeString()}
        </div>
      )}

      {/* Main Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium opacity-90">
              Calls in Queue
            </CardTitle>
            <PhoneIncoming className="h-5 w-5 opacity-80" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold">
              {loading ? "..." : data?.summary.totalCallsWaiting || 0}
            </div>
            <p className="text-sm opacity-80 mt-1">
              {data?.summary.totalCallsInProgress || 0} in progress
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium opacity-90">
              Available Agents
            </CardTitle>
            <Users className="h-5 w-5 opacity-80" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold">
              {loading
                ? "..."
                : `${data?.summary.totalAgentsAvailable || 0}/${data?.summary.totalAgents || 0}`}
            </div>
            <p className="text-sm opacity-80 mt-1">Ready to take calls</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-500 to-amber-600 text-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium opacity-90">
              Total Calls Today
            </CardTitle>
            <Phone className="h-5 w-5 opacity-80" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold">
              {loading ? "..." : data?.summary.totalCallsToday || 0}
            </div>
            <p className="text-sm opacity-80 mt-1">
              {data?.summary.totalAnswered || 0} answered
            </p>
          </CardContent>
        </Card>

        <Card
          className={`bg-gradient-to-br ${
            (data?.summary.totalAbandoned || 0) > 5
              ? "from-red-500 to-red-600"
              : "from-purple-500 to-purple-600"
          } text-white`}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium opacity-90">
              Abandoned Calls
            </CardTitle>
            <PhoneOff className="h-5 w-5 opacity-80" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold">
              {loading ? "..." : data?.summary.totalAbandoned || 0}
            </div>
            <p className="text-sm opacity-80 mt-1">
              {data?.callGroups?.length
                ? `${Math.round(
                    data.callGroups.reduce((sum, cg) => sum + cg.abandonRate, 0) /
                      data.callGroups.length
                  )}% abandon rate`
                : "0% abandon rate"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Hourly Call Volume */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-500" />
              Call Volume Today
            </CardTitle>
            <CardDescription>Calls per hour</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.hourlyVolume || []}>
                  <defs>
                    <linearGradient id="colorCalls" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorAnswered" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="hour" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="calls"
                    stroke="#3b82f6"
                    fillOpacity={1}
                    fill="url(#colorCalls)"
                    name="Total Calls"
                  />
                  <Area
                    type="monotone"
                    dataKey="answered"
                    stroke="#10b981"
                    fillOpacity={1}
                    fill="url(#colorAnswered)"
                    name="Answered"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Call Distribution Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingDown className="h-5 w-5 text-green-500" />
              Call Distribution
            </CardTitle>
            <CardDescription>Today&apos;s call outcomes</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute flex flex-col items-center">
                <span className="text-3xl font-bold">
                  {data?.summary.avgServiceLevel || 100}%
                </span>
                <span className="text-xs text-muted-foreground">SLA</span>
              </div>
            </div>
            <div className="flex justify-center gap-4 mt-4">
              {pieData.map((entry, index) => (
                <div key={entry.name} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <span className="text-sm">
                    {entry.name}: {entry.value}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Call Groups Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(data?.callGroups || []).map((cg) => (
          <Card key={cg.id} className="overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-850">
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Headphones className="h-5 w-5 text-blue-500" />
                  {cg.name}
                </span>
                <Badge variant="outline">Ext: {cg.extension}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">
                    {cg.callsWaiting}
                  </div>
                  <div className="text-xs text-muted-foreground">In Queue</div>
                </div>
                <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">
                    {cg.agentsAvailable}/{cg.agentsTotal}
                  </div>
                  <div className="text-xs text-muted-foreground">Available</div>
                </div>
                <div className="text-center p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-amber-600">
                    {cg.answeredToday}
                  </div>
                  <div className="text-xs text-muted-foreground">Answered</div>
                </div>
                <div className="text-center p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-red-600">
                    {cg.abandonRate}%
                  </div>
                  <div className="text-xs text-muted-foreground">Abandon Rate</div>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Avg Talk Time:</span>
                  <span className="font-medium">
                    {formatDuration(cg.avgTalkTime)}
                  </span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-muted-foreground">Calls In Progress:</span>
                  <span className="font-medium">{cg.callsInProgress}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Agent Status Grid */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-green-500" />
            Agent Status
          </CardTitle>
          <CardDescription>Real-time agent availability</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {(data?.agents || []).map((agent) => (
              <div
                key={agent.extension}
                className={`p-3 rounded-lg border ${
                  agent.status === "busy"
                    ? "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20"
                    : agent.status === "available"
                    ? "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20"
                    : agent.status === "away"
                    ? "border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-900/20"
                    : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-3 h-3 rounded-full ${agentStatusColors[agent.status]}`}
                  />
                  <span className="font-medium">{agent.extension}</span>
                </div>
                <div className="text-sm text-muted-foreground truncate mt-1">
                  {agent.name || "Extension"}
                </div>
                <div className="text-xs mt-2">
                  {agent.currentCall ? (
                    <div className="flex items-center gap-1 text-red-600">
                      <Phone className="h-3 w-3" />
                      {formatDuration(agent.currentCall.duration)}
                    </div>
                  ) : (
                    <span className="text-green-600 capitalize">{agent.status}</span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {agent.callsToday} calls today
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Alerts Section */}
      {data?.summary && data.summary.totalCallsWaiting > 3 && (
        <Card className="border-amber-500 bg-amber-50 dark:bg-amber-900/20">
          <CardContent className="flex items-center gap-4 py-4">
            <AlertTriangle className="h-8 w-8 text-amber-600" />
            <div>
              <h3 className="font-semibold text-amber-800 dark:text-amber-200">
                High Queue Volume
              </h3>
              <p className="text-sm text-amber-700 dark:text-amber-300">
                There are {data.summary.totalCallsWaiting} calls waiting in queue.
                Consider adding more agents.
              </p>
            </div>
            <Button variant="outline" className="ml-auto" size="sm">
              <Volume2 className="h-4 w-4 mr-2" />
              Notify Supervisors
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}


