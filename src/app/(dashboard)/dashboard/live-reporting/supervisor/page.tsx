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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  PhoneIncoming,
  PhoneOff,
  Users,
  Clock,
  Phone,
  Headphones,
  RefreshCw,
  Eye,
  AlertTriangle,
  Mic,
  MicOff,
  PhoneForwarded,
  UserCheck,
  BarChart3,
} from "lucide-react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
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

interface CallRecord {
  id: string
  callerIdNumber: string
  callerIdName: string | null
  destinationNumber: string
  direction: string
  startTime: string
  duration: number
  billsec: number
  answered: boolean
  hangupCause: string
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
  todayCalls: CallRecord[]
  timestamp: string
}

const agentStatusColors = {
  available: "bg-green-500",
  busy: "bg-red-500",
  away: "bg-yellow-500",
  offline: "bg-gray-400",
}

export default function SupervisorWallboardPage() {
  const { data: session } = useSession()
  const [data, setData] = useState<WallboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [selectedTenant, setSelectedTenant] = useState<string>("")
  const [callGroups, setCallGroups] = useState<{ id: string; name: string }[]>([])
  const [selectedCallGroup, setSelectedCallGroup] = useState<string>("")
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [activeTab, setActiveTab] = useState("agents")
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

    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }

    const params = new URLSearchParams()
    params.set("tenantId", selectedTenant)
    if (selectedCallGroup) {
      params.set("callGroupIds", selectedCallGroup)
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
      setTimeout(connectSSE, 5000)
    }

    return () => {
      eventSource.close()
    }
  }, [selectedTenant, selectedCallGroup, autoRefresh])

  useEffect(() => {
    const cleanup = connectSSE()
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
      }
      cleanup?.()
    }
  }, [connectSSE])

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
  }

  // Get selected call group data
  const selectedCG = data?.callGroups?.find((cg) => cg.id === selectedCallGroup)

  // Agent performance data for bar chart
  const agentPerformanceData = (data?.agents || [])
    .filter((a) => a.callsToday > 0)
    .sort((a, b) => b.callsToday - a.callsToday)
    .slice(0, 10)
    .map((a) => ({
      name: a.extension,
      calls: a.callsToday,
    }))

  return (
    <div className="p-6 space-y-6 bg-slate-900 text-white min-h-screen">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Eye className="h-8 w-8 text-purple-400" />
            Supervisor Dashboard
          </h1>
          <p className="text-slate-400">
            Detailed real-time monitoring and control
          </p>
        </div>

        <div className="flex items-center gap-4">
          {session?.user?.role === "superadmin" && tenants.length > 0 && (
            <Select value={selectedTenant} onValueChange={setSelectedTenant}>
              <SelectTrigger className="w-[200px] bg-slate-800 border-slate-700">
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

          {callGroups.length > 0 && (
            <Select
              value={selectedCallGroup}
              onValueChange={setSelectedCallGroup}
            >
              <SelectTrigger className="w-[200px] bg-slate-800 border-slate-700">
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

          <Button
            variant={autoRefresh ? "default" : "outline"}
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={autoRefresh ? "bg-green-600 hover:bg-green-700" : ""}
          >
            <RefreshCw
              className={`h-4 w-4 mr-2 ${autoRefresh ? "animate-spin" : ""}`}
            />
            {autoRefresh ? "Live" : "Paused"}
          </Button>
        </div>
      </div>

      {lastUpdate && (
        <div className="text-sm text-slate-400">
          Last updated: {lastUpdate.toLocaleTimeString()}
        </div>
      )}

      {/* Quick Stats Row */}
      <div className="grid gap-4 md:grid-cols-4 lg:grid-cols-8">
        <Card className="bg-slate-800 border-slate-700">
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-400">
                {data?.summary.totalCallsWaiting || 0}
              </div>
              <div className="text-xs text-slate-400">In Queue</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-green-400">
                {data?.summary.totalCallsInProgress || 0}
              </div>
              <div className="text-xs text-slate-400">Active Calls</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-emerald-400">
                {data?.summary.totalAgentsAvailable || 0}
              </div>
              <div className="text-xs text-slate-400">Available</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-amber-400">
                {data?.agents?.filter((a) => a.status === "busy").length || 0}
              </div>
              <div className="text-xs text-slate-400">On Call</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-400">
                {data?.summary.totalCallsToday || 0}
              </div>
              <div className="text-xs text-slate-400">Total Today</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-cyan-400">
                {data?.summary.totalAnswered || 0}
              </div>
              <div className="text-xs text-slate-400">Answered</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-red-400">
                {data?.summary.totalAbandoned || 0}
              </div>
              <div className="text-xs text-slate-400">Abandoned</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-teal-400">
                {data?.summary.avgServiceLevel || 100}%
              </div>
              <div className="text-xs text-slate-400">SLA</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-slate-800 border-slate-700">
          <TabsTrigger value="agents" className="data-[state=active]:bg-slate-700">
            <Users className="h-4 w-4 mr-2" />
            Agents
          </TabsTrigger>
          <TabsTrigger value="calls" className="data-[state=active]:bg-slate-700">
            <Phone className="h-4 w-4 mr-2" />
            Recent Calls
          </TabsTrigger>
          <TabsTrigger value="queues" className="data-[state=active]:bg-slate-700">
            <Headphones className="h-4 w-4 mr-2" />
            Call Groups
          </TabsTrigger>
          <TabsTrigger
            value="performance"
            className="data-[state=active]:bg-slate-700"
          >
            <BarChart3 className="h-4 w-4 mr-2" />
            Performance
          </TabsTrigger>
        </TabsList>

        {/* Agents Tab */}
        <TabsContent value="agents" className="mt-4">
          <Card className="bg-slate-800 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white">Agent Status & Activity</CardTitle>
              <CardDescription className="text-slate-400">
                Real-time agent monitoring with intervention options
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-700">
                    <TableHead className="text-slate-300">Status</TableHead>
                    <TableHead className="text-slate-300">Extension</TableHead>
                    <TableHead className="text-slate-300">Name</TableHead>
                    <TableHead className="text-slate-300">Current Call</TableHead>
                    <TableHead className="text-slate-300">Duration</TableHead>
                    <TableHead className="text-slate-300">Calls Today</TableHead>
                    <TableHead className="text-slate-300">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.agents || []).map((agent) => (
                    <TableRow
                      key={agent.extension}
                      className="border-slate-700 hover:bg-slate-700/50"
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-3 h-3 rounded-full ${agentStatusColors[agent.status]}`}
                          />
                          <span className="capitalize text-sm">{agent.status}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono">{agent.extension}</TableCell>
                      <TableCell>{agent.name || "-"}</TableCell>
                      <TableCell>
                        {agent.currentCall ? (
                          <span className="flex items-center gap-1 text-amber-400">
                            <Phone className="h-3 w-3" />
                            {agent.currentCall.callerNumber}
                          </span>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        {agent.currentCall ? (
                          <Badge variant="outline" className="border-amber-500 text-amber-400">
                            {formatDuration(agent.currentCall.duration)}
                          </Badge>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>{agent.callsToday}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {agent.currentCall && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-blue-400 hover:text-blue-300"
                                title="Listen"
                              >
                                <Headphones className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-green-400 hover:text-green-300"
                                title="Whisper"
                              >
                                <Mic className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-purple-400 hover:text-purple-300"
                                title="Barge"
                              >
                                <PhoneForwarded className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-slate-400 hover:text-slate-300"
                            title="View History"
                          >
                            <Clock className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Recent Calls Tab */}
        <TabsContent value="calls" className="mt-4">
          <Card className="bg-slate-800 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white">Recent Calls</CardTitle>
              <CardDescription className="text-slate-400">
                Latest call activity
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-700">
                    <TableHead className="text-slate-300">Time</TableHead>
                    <TableHead className="text-slate-300">Caller ID</TableHead>
                    <TableHead className="text-slate-300">Destination</TableHead>
                    <TableHead className="text-slate-300">Direction</TableHead>
                    <TableHead className="text-slate-300">Duration</TableHead>
                    <TableHead className="text-slate-300">Status</TableHead>
                    <TableHead className="text-slate-300">Hangup Cause</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.todayCalls || []).slice(0, 20).map((call) => (
                    <TableRow
                      key={call.id}
                      className="border-slate-700 hover:bg-slate-700/50"
                    >
                      <TableCell className="font-mono text-sm">
                        {formatTime(call.startTime)}
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{call.callerIdNumber}</div>
                          {call.callerIdName && (
                            <div className="text-xs text-slate-400">
                              {call.callerIdName}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono">
                        {call.destinationNumber}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            call.direction === "inbound"
                              ? "border-blue-500 text-blue-400"
                              : "border-green-500 text-green-400"
                          }
                        >
                          {call.direction === "inbound" ? (
                            <PhoneIncoming className="h-3 w-3 mr-1" />
                          ) : (
                            <Phone className="h-3 w-3 mr-1" />
                          )}
                          {call.direction}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatDuration(call.billsec)}</TableCell>
                      <TableCell>
                        {call.answered ? (
                          <Badge className="bg-green-600">Answered</Badge>
                        ) : (
                          <Badge className="bg-red-600">Missed</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400">
                        {call.hangupCause?.replace(/_/g, " ") || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Call Groups Tab */}
        <TabsContent value="queues" className="mt-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(data?.callGroups || []).map((cg) => (
              <Card
                key={cg.id}
                className={`bg-slate-800 border-slate-700 ${
                  selectedCallGroup === cg.id ? "ring-2 ring-purple-500" : ""
                }`}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-white">
                    <span className="flex items-center gap-2">
                      <Headphones className="h-5 w-5 text-purple-400" />
                      {cg.name}
                    </span>
                    <Badge variant="outline" className="border-slate-600">
                      {cg.extension}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="text-center p-2 bg-slate-700 rounded">
                      <div className="text-xl font-bold text-blue-400">
                        {cg.callsWaiting}
                      </div>
                      <div className="text-xs text-slate-400">Waiting</div>
                    </div>
                    <div className="text-center p-2 bg-slate-700 rounded">
                      <div className="text-xl font-bold text-green-400">
                        {cg.agentsAvailable}/{cg.agentsTotal}
                      </div>
                      <div className="text-xs text-slate-400">Available</div>
                    </div>
                    <div className="text-center p-2 bg-slate-700 rounded">
                      <div className="text-xl font-bold text-cyan-400">
                        {cg.answeredToday}
                      </div>
                      <div className="text-xs text-slate-400">Answered</div>
                    </div>
                    <div className="text-center p-2 bg-slate-700 rounded">
                      <div
                        className={`text-xl font-bold ${
                          cg.abandonRate > 10 ? "text-red-400" : "text-amber-400"
                        }`}
                      >
                        {cg.abandonRate}%
                      </div>
                      <div className="text-xs text-slate-400">Abandon</div>
                    </div>
                  </div>

                  {cg.callsWaiting > 0 && (
                    <div className="flex items-center gap-2 text-amber-400 text-sm bg-amber-900/20 p-2 rounded">
                      <AlertTriangle className="h-4 w-4" />
                      {cg.callsWaiting} caller(s) waiting
                    </div>
                  )}

                  <div className="mt-3 pt-3 border-t border-slate-700">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Avg Talk:</span>
                      <span className="font-medium">
                        {formatDuration(cg.avgTalkTime)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm mt-1">
                      <span className="text-slate-400">In Progress:</span>
                      <span className="font-medium">{cg.callsInProgress}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="mt-4">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Hourly Volume Chart */}
            <Card className="bg-slate-800 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white">Hourly Call Volume</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data?.hourlyVolume || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="hour" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1e293b",
                          borderColor: "#475569",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="calls"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        name="Total Calls"
                      />
                      <Line
                        type="monotone"
                        dataKey="answered"
                        stroke="#10b981"
                        strokeWidth={2}
                        name="Answered"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Agent Performance Bar Chart */}
            <Card className="bg-slate-800 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white">Top Agents by Calls</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={agentPerformanceData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                      <YAxis
                        dataKey="name"
                        type="category"
                        stroke="#94a3b8"
                        fontSize={12}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1e293b",
                          borderColor: "#475569",
                        }}
                      />
                      <Bar dataKey="calls" fill="#8b5cf6" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Summary Stats */}
          <Card className="bg-slate-800 border-slate-700 mt-6">
            <CardHeader>
              <CardTitle className="text-white">Today&apos;s Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-4">
                <div className="text-center p-4 bg-slate-700 rounded-lg">
                  <UserCheck className="h-8 w-8 mx-auto text-green-400 mb-2" />
                  <div className="text-2xl font-bold">
                    {data?.summary.totalAnswered || 0}
                  </div>
                  <div className="text-sm text-slate-400">
                    Calls Answered
                  </div>
                  <div className="text-xs text-green-400 mt-1">
                    {data?.summary.totalCallsToday
                      ? `${Math.round((data.summary.totalAnswered / data.summary.totalCallsToday) * 100)}% answer rate`
                      : "0%"}
                  </div>
                </div>

                <div className="text-center p-4 bg-slate-700 rounded-lg">
                  <PhoneOff className="h-8 w-8 mx-auto text-red-400 mb-2" />
                  <div className="text-2xl font-bold">
                    {data?.summary.totalAbandoned || 0}
                  </div>
                  <div className="text-sm text-slate-400">
                    Abandoned Calls
                  </div>
                  <div className="text-xs text-red-400 mt-1">
                    {data?.summary.totalCallsToday
                      ? `${Math.round((data.summary.totalAbandoned / data.summary.totalCallsToday) * 100)}% abandon rate`
                      : "0%"}
                  </div>
                </div>

                <div className="text-center p-4 bg-slate-700 rounded-lg">
                  <Clock className="h-8 w-8 mx-auto text-blue-400 mb-2" />
                  <div className="text-2xl font-bold">
                    {data?.callGroups?.length
                      ? formatDuration(
                          Math.round(
                            data.callGroups.reduce((s, c) => s + c.avgTalkTime, 0) /
                              data.callGroups.length
                          )
                        )
                      : "0:00"}
                  </div>
                  <div className="text-sm text-slate-400">
                    Avg Talk Time
                  </div>
                </div>

                <div className="text-center p-4 bg-slate-700 rounded-lg">
                  <Users className="h-8 w-8 mx-auto text-purple-400 mb-2" />
                  <div className="text-2xl font-bold">
                    {data?.summary.totalAgents || 0}
                  </div>
                  <div className="text-sm text-slate-400">
                    Total Agents
                  </div>
                  <div className="text-xs text-purple-400 mt-1">
                    {data?.summary.totalAgentsAvailable || 0} available now
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}


