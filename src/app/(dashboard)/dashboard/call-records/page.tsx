"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { useTenant } from "@/lib/tenant-context"
import { 
  Phone, PhoneIncoming, PhoneOutgoing, PhoneMissed, ArrowLeftRight,
  Search, RefreshCw, Calendar, ChevronLeft, ChevronRight, Clock,
  CheckCircle, XCircle, Filter
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface CallRecord {
  id: string
  uuid: string
  callerIdName: string | null
  callerIdNumber: string | null
  callerExtension: string | null
  destinationNumber: string
  direction: string
  context: string | null
  startTime: string
  answerTime: string | null
  endTime: string | null
  duration: number
  billsec: number
  hangupCause: string | null
  answered: boolean
  tenant: { id: string; name: string } | null
}

interface Stats {
  total: number
  answered: number
  missed: number
  totalDuration: number
  totalBillsec: number
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function CallRecordsPage() {
  const { data: session } = useSession()
  const { selectedTenant } = useTenant()
  
  const [callRecords, setCallRecords] = useState<CallRecord[]>([])
  const [stats, setStats] = useState<Stats>({ total: 0, answered: 0, missed: 0, totalDuration: 0, totalBillsec: 0 })
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 50, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(false)

  // Filters
  const [search, setSearch] = useState("")
  const [direction, setDirection] = useState("all")
  const [status, setStatus] = useState("all")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const isSuperadmin = session?.user?.role === "superadmin"
  const userTenantId = session?.user?.tenantId

  const loadCallRecords = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", pagination.page.toString())
      params.set("limit", pagination.limit.toString())
      
      if (isSuperadmin && selectedTenant) {
        params.set("tenantId", selectedTenant.id)
      } else if (userTenantId) {
        params.set("tenantId", userTenantId)
      }
      
      if (search) params.set("search", search)
      if (direction !== "all") params.set("direction", direction)
      if (status !== "all") params.set("status", status)
      if (startDate) params.set("startDate", startDate)
      if (endDate) params.set("endDate", endDate)

      const res = await fetch(`/api/call-records?${params.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setCallRecords(data.callRecords)
        setStats(data.stats)
        setPagination(data.pagination)
      }
    } catch (error) {
      console.error("Failed to load call records:", error)
    } finally {
      setLoading(false)
    }
  }, [pagination.page, pagination.limit, isSuperadmin, selectedTenant, userTenantId, search, direction, status, startDate, endDate])

  useEffect(() => {
    loadCallRecords()
  }, [loadCallRecords])

  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(loadCallRecords, 5000)
      return () => clearInterval(interval)
    }
  }, [autoRefresh, loadCallRecords])

  function formatDuration(seconds: number): string {
    if (seconds === 0) return "-"
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    if (mins === 0) return `${secs}s`
    return `${mins}m ${secs}s`
  }

  function formatTime(dateStr: string): string {
    const date = new Date(dateStr)
    return date.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
  }

  function getDirectionIcon(dir: string, answered: boolean) {
    if (dir === "inbound") {
      return answered ? (
        <PhoneIncoming className="h-4 w-4 text-emerald-500" />
      ) : (
        <PhoneMissed className="h-4 w-4 text-red-500" />
      )
    } else if (dir === "outbound") {
      return answered ? (
        <PhoneOutgoing className="h-4 w-4 text-blue-500" />
      ) : (
        <PhoneOutgoing className="h-4 w-4 text-amber-500" />
      )
    } else {
      return <ArrowLeftRight className="h-4 w-4 text-violet-500" />
    }
  }

  function getStatusBadge(answered: boolean, hangupCause: string | null) {
    if (answered) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
          <CheckCircle className="h-3 w-3" />
          Answered
        </span>
      )
    }
    
    if (hangupCause === "ORIGINATOR_CANCEL") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
          Cancelled
        </span>
      )
    }
    
    if (hangupCause === "USER_BUSY") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
          Busy
        </span>
      )
    }
    
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
        <XCircle className="h-3 w-3" />
        Missed
      </span>
    )
  }

  function handlePageChange(newPage: number) {
    setPagination((prev) => ({ ...prev, page: newPage }))
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
            <Phone className="h-7 w-7 text-blue-600" />
            Call Records
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            View all call history and details
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={autoRefresh ? "default" : "outline"}
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${autoRefresh ? "animate-spin" : ""}`} />
            {autoRefresh ? "Auto-refreshing" : "Auto-refresh"}
          </Button>
          <Button variant="outline" size="sm" onClick={loadCallRecords} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <Phone className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Total Calls</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.total}</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
              <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Answered</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.answered}</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900/30">
              <PhoneMissed className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Missed</p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">{stats.missed}</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-violet-100 dark:bg-violet-900/30">
              <Clock className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Talk Time</p>
              <p className="text-2xl font-bold text-violet-600 dark:text-violet-400">
                {formatDuration(stats.totalBillsec)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="h-4 w-4 text-slate-500" />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Filters</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {/* Search */}
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search caller/destination..."
              className="pl-10"
            />
          </div>

          {/* Direction */}
          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
            className="h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
          >
            <option value="all">All Directions</option>
            <option value="inbound">Inbound</option>
            <option value="outbound">Outbound</option>
            <option value="internal">Internal</option>
          </select>

          {/* Status */}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
          >
            <option value="all">All Status</option>
            <option value="answered">Answered</option>
            <option value="missed">Missed</option>
          </select>

          {/* Date Range */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Calendar className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-2 text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Call Records Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Date/Time
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider w-12">
                  Dir
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  From
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  To
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Duration
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Hangup Cause
                </th>
                {isSuperadmin && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Tenant
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {loading && callRecords.length === 0 ? (
                <tr>
                  <td colSpan={isSuperadmin ? 8 : 7} className="px-4 py-12 text-center">
                    <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto"></div>
                    <p className="text-slate-500 mt-4">Loading call records...</p>
                  </td>
                </tr>
              ) : callRecords.length === 0 ? (
                <tr>
                  <td colSpan={isSuperadmin ? 8 : 7} className="px-4 py-12 text-center">
                    <Phone className="h-12 w-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                    <p className="text-slate-500 dark:text-slate-400">No call records found</p>
                    <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">
                      Call records will appear here after calls are made
                    </p>
                  </td>
                </tr>
              ) : (
                callRecords.map((record) => (
                  <tr
                    key={record.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                      {formatTime(record.startTime)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center" title={record.direction}>
                        {getDirectionIcon(record.direction, record.answered)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">
                          {record.callerIdNumber || "Unknown"}
                        </p>
                        {record.callerIdName && record.callerIdName !== record.callerIdNumber && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {record.callerIdName}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {record.destinationNumber}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm">
                        <p className="text-slate-900 dark:text-white">
                          {formatDuration(record.billsec)}
                        </p>
                        {record.duration > 0 && record.duration !== record.billsec && (
                          <p className="text-xs text-slate-500">
                            Ring: {formatDuration(record.duration - record.billsec)}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {getStatusBadge(record.answered, record.hangupCause)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {record.hangupCause || "-"}
                      </span>
                    </td>
                    {isSuperadmin && (
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {record.tenant?.name || "-"}
                        </span>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} records
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-slate-600 dark:text-slate-400">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page === pagination.totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

