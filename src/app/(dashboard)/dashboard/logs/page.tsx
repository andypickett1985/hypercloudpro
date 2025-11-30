"use client"

import { useState, useEffect, useRef } from "react"
import { useSession } from "next-auth/react"
import { redirect } from "next/navigation"
import { FileText, RefreshCw, Search, Phone, Server, Activity, AlertTriangle, Radio, Terminal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type LogType = "freeswitch" | "registrations" | "sofia" | "siptrace" | "authfail" | "realtime"

const logTypes = [
  { id: "freeswitch" as LogType, name: "System Logs", icon: FileText, description: "Main FreeSWITCH system logs" },
  { id: "siptrace" as LogType, name: "SIP Trace", icon: Radio, description: "SIP message trace (REGISTER, INVITE, etc.)" },
  { id: "authfail" as LogType, name: "Auth Failures", icon: AlertTriangle, description: "Authentication failures and rejections" },
  { id: "registrations" as LogType, name: "Registrations", icon: Phone, description: "Currently active SIP registrations" },
  { id: "sofia" as LogType, name: "Sofia Status", icon: Server, description: "SIP stack status" },
  { id: "realtime" as LogType, name: "Live Traffic", icon: Activity, description: "Real-time SIP packet capture" },
]

export default function LogsPage() {
  const { data: session, status } = useSession()
  const [activeTab, setActiveTab] = useState<LogType>("siptrace")
  const [logs, setLogs] = useState("")
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState("")
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [cmdOutput, setCmdOutput] = useState("")
  const logContainerRef = useRef<HTMLPreElement>(null)

  // Redirect non-superadmins
  useEffect(() => {
    if (status === "authenticated" && session?.user?.role !== "superadmin") {
      redirect("/dashboard")
    }
  }, [session, status])

  async function fetchLogs() {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        type: activeTab,
        lines: "300",
        ...(filter && { filter }),
      })
      const res = await fetch(`/api/logs?${params}`)
      if (res.ok) {
        const data = await res.json()
        setLogs(data.logs)
        // Scroll to bottom
        if (logContainerRef.current) {
          logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight
        }
      }
    } catch (error) {
      console.error("Failed to fetch logs:", error)
    } finally {
      setLoading(false)
    }
  }

  async function runCommand(cmd: string) {
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: cmd }),
      })
      if (res.ok) {
        const data = await res.json()
        setCmdOutput(data.output)
        // Refresh logs after command
        setTimeout(fetchLogs, 500)
      }
    } catch (error) {
      console.error("Failed to run command:", error)
    }
  }

  useEffect(() => {
    fetchLogs()
  }, [activeTab])

  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(fetchLogs, activeTab === "realtime" ? 2000 : 3000)
      return () => clearInterval(interval)
    }
  }, [autoRefresh, activeTab, filter])

  function highlightLogs(text: string): string {
    return text
      .replace(/\[ERR\]/g, '<span class="text-red-500 font-semibold">[ERR]</span>')
      .replace(/\[WARNING\]/g, '<span class="text-amber-500 font-semibold">[WARNING]</span>')
      .replace(/\[NOTICE\]/g, '<span class="text-blue-500">[NOTICE]</span>')
      .replace(/\[INFO\]/g, '<span class="text-green-500">[INFO]</span>')
      .replace(/\[CRIT\]/g, '<span class="text-red-600 font-bold">[CRIT]</span>')
      .replace(/\[DEBUG\]/g, '<span class="text-slate-400">[DEBUG]</span>')
      .replace(/(REGISTER|INVITE|ACK|BYE|CANCEL|OPTIONS)/g, '<span class="text-violet-400 font-semibold">$1</span>')
      .replace(/(recv|send) (\d+)/g, '<span class="text-cyan-400">$1</span> <span class="text-yellow-400">$2</span>')
      .replace(/(SIP\/2\.0 \d{3})/g, '<span class="text-emerald-400 font-semibold">$1</span>')
      .replace(/(401 Unauthorized|403 Forbidden|407 Proxy Authentication Required)/g, '<span class="text-red-400 font-bold">$1</span>')
      .replace(/(200 OK|Registered)/gi, '<span class="text-green-400 font-bold">$1</span>')
      .replace(/(AUTH_?FAIL|auth.*fail|Fail|DENIED|rejected)/gi, '<span class="text-red-500 font-semibold">$1</span>')
      .replace(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?/g, '<span class="text-cyan-300">$1$2</span>')
      .replace(/(From:|To:|Contact:|Call-ID:|CSeq:)/g, '<span class="text-slate-400">$1</span>')
      .replace(/(WWW-Authenticate|Authorization|Proxy-Authenticate)/g, '<span class="text-amber-400">$1</span>')
  }

  if (status === "loading") {
    return <div className="p-8">Loading...</div>
  }

  return (
    <div className="p-8 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
            <FileText className="h-7 w-7 text-violet-600" />
            System Logs
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            View FreeSWITCH logs, SIP traces, and registration status
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant={autoRefresh ? "default" : "outline"}
            onClick={() => setAutoRefresh(!autoRefresh)}
            className="gap-2"
          >
            <Activity className={`h-4 w-4 ${autoRefresh ? "animate-pulse" : ""}`} />
            {autoRefresh ? "Auto ON" : "Auto OFF"}
          </Button>
          <Button onClick={fetchLogs} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2 mb-4">
        <span className="text-sm text-slate-500 dark:text-slate-400 py-1">Quick:</span>
        <Button size="sm" variant="outline" onClick={() => runCommand("sofia global siptrace on")}>
          Enable SIP Trace
        </Button>
        <Button size="sm" variant="outline" onClick={() => runCommand("sofia loglevel all 9")}>
          Max Debug
        </Button>
        <Button size="sm" variant="outline" onClick={() => runCommand("sofia loglevel all 0")}>
          Normal Logging
        </Button>
        <Button size="sm" variant="outline" onClick={() => runCommand("reloadxml")}>
          Reload XML
        </Button>
      </div>

      {/* Command output */}
      {cmdOutput && (
        <div className="mb-4 p-3 bg-slate-100 dark:bg-slate-800 rounded-lg text-sm font-mono">
          <span className="text-slate-500">Command output:</span> {cmdOutput}
          <button onClick={() => setCmdOutput("")} className="ml-2 text-slate-400 hover:text-slate-600">×</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-4">
        {logTypes.map((type) => (
          <button
            key={type.id}
            onClick={() => setActiveTab(type.id)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === type.id
                ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
            } border border-slate-200 dark:border-slate-700`}
          >
            <type.icon className="h-4 w-4" />
            {type.name}
          </button>
        ))}
      </div>

      {/* Filter */}
      {(activeTab === "freeswitch" || activeTab === "siptrace") && (
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchLogs()}
              placeholder="Filter logs (e.g., 1001, REGISTER, 401)..."
              className="pl-9"
            />
          </div>
          <Button onClick={fetchLogs} variant="outline">
            Apply
          </Button>
        </div>
      )}

      {/* Log output */}
      <div className="flex-1 min-h-0 bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
        <div className="bg-slate-800 px-4 py-2 border-b border-slate-700 flex items-center justify-between">
          <span className="text-sm text-slate-400">
            {logTypes.find(t => t.id === activeTab)?.description}
          </span>
          <div className="flex items-center gap-3">
            {loading && (
              <span className="text-xs text-violet-400 animate-pulse">Fetching...</span>
            )}
            <span className="text-xs text-slate-500">
              {logs.split('\n').filter(l => l.trim()).length} lines
            </span>
          </div>
        </div>
        <pre
          ref={logContainerRef}
          className="p-4 text-xs font-mono text-slate-300 overflow-auto h-[calc(100%-40px)] whitespace-pre-wrap leading-relaxed"
          dangerouslySetInnerHTML={{ __html: highlightLogs(logs) || "No logs available. Try enabling SIP Trace and registering a phone." }}
        />
      </div>

      {/* Tips */}
      <div className="mt-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800 p-4">
        <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-100 mb-2 flex items-center gap-2">
          <Terminal className="h-4 w-4" />
          Debugging Registration Issues
        </h3>
        <div className="text-sm text-amber-800 dark:text-amber-200 space-y-1">
          <p>1. Click <strong>&quot;Enable SIP Trace&quot;</strong> then <strong>&quot;Max Debug&quot;</strong> to see all SIP messages</p>
          <p>2. Check <strong>&quot;Auth Failures&quot;</strong> tab for authentication-specific errors</p>
          <p>3. Look for <span className="text-red-500">401 Unauthorized</span> responses - these indicate wrong password</p>
          <p>4. Extension 1001 password: <code className="bg-amber-100 dark:bg-amber-800 px-1 rounded">fVoXyKHNLbc2</code> (domain: <code className="bg-amber-100 dark:bg-amber-800 px-1 rounded">default</code>)</p>
        </div>
      </div>
    </div>
  )
}
