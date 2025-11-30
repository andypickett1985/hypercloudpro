"use client"

import { useState, useEffect, useCallback } from "react"
import { useTenant } from "@/lib/tenant-context"
import {
  Settings,
  Phone,
  ArrowRightLeft,
  Plus,
  Trash2,
  Save,
  AlertCircle,
  CheckCircle,
  ChevronDown,
  RotateCcw,
} from "lucide-react"

interface SipProvider {
  id: string
  name: string
  description: string | null
}

interface OutboundRoute {
  id: string
  name: string
  pattern: string
  priority: number
  providerId: string
  failoverProviderId: string | null
  enabled: boolean
  provider: { id: string; name: string }
  failoverProvider: { id: string; name: string } | null
}

interface TenantWithOutbound {
  id: string
  name: string
  outboundProviderId: string | null
  failoverProviderId: string | null
  outboundProvider: { id: string; name: string; description: string | null } | null
  failoverProvider: { id: string; name: string; description: string | null } | null
  outboundRoutes: OutboundRoute[]
}

// Pre-defined UK patterns
const UK_PATTERNS = [
  { name: "UK Geographic", pattern: "^0[1-2]", description: "01, 02 numbers (landlines)" },
  { name: "UK Non-Geographic", pattern: "^03", description: "03 numbers (national rate)" },
  { name: "UK Mobile", pattern: "^07", description: "07 numbers (mobile)" },
  { name: "UK Premium", pattern: "^09", description: "09 numbers (premium rate)" },
  { name: "International", pattern: "^00|^\\+", description: "00 or + prefix (international)" },
]

export default function SettingsPage() {
  const { selectedTenant, isLoading: tenantLoading } = useTenant()
  const [activeTab, setActiveTab] = useState<"simple" | "prefix" | "advanced">("simple")
  
  // Data
  const [tenant, setTenant] = useState<TenantWithOutbound | null>(null)
  const [providers, setProviders] = useState<SipProvider[]>([])
  const [routes, setRoutes] = useState<OutboundRoute[]>([])
  
  // Form state
  const [defaultProvider, setDefaultProvider] = useState<string>("")
  const [failoverProvider, setFailoverProvider] = useState<string>("")
  const [newRoute, setNewRoute] = useState({ name: "", pattern: "", providerId: "", failoverProviderId: "" })
  const [customPattern, setCustomPattern] = useState("")
  
  // UI state
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const fetchData = useCallback(async () => {
    if (!selectedTenant) return
    
    setLoading(true)
    try {
      const [tenantRes, providersRes, routesRes] = await Promise.all([
        fetch(`/api/tenants/${selectedTenant.id}`),
        fetch("/api/providers"),
        fetch(`/api/outbound-routes?tenantId=${selectedTenant.id}`),
      ])

      if (tenantRes.ok) {
        const tenantData = await tenantRes.json()
        setTenant(tenantData)
        setDefaultProvider(tenantData.outboundProviderId || "")
        setFailoverProvider(tenantData.failoverProviderId || "")
      }

      if (providersRes.ok) {
        const providersData = await providersRes.json()
        setProviders(providersData.filter((p: SipProvider & { enabled: boolean }) => p.enabled))
      }

      if (routesRes.ok) {
        const routesData = await routesRes.json()
        setRoutes(routesData)
      }
    } catch (error) {
      console.error("Error fetching data:", error)
      setMessage({ type: "error", text: "Failed to load settings" })
    } finally {
      setLoading(false)
    }
  }, [selectedTenant])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const saveDefaultProvider = async () => {
    if (!selectedTenant) return
    
    setSaving(true)
    setMessage(null)
    
    try {
      const res = await fetch(`/api/tenants/${selectedTenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outboundProviderId: defaultProvider || null,
          failoverProviderId: failoverProvider || null,
        }),
      })

      if (res.ok) {
        setMessage({ type: "success", text: "Outbound settings saved successfully" })
        fetchData()
      } else {
        setMessage({ type: "error", text: "Failed to save settings" })
      }
    } catch (error) {
      console.error("Error saving:", error)
      setMessage({ type: "error", text: "Failed to save settings" })
    } finally {
      setSaving(false)
    }
  }

  const addRoute = async (pattern: { name: string; pattern: string } | null = null) => {
    if (!selectedTenant) return
    
    const routeData = pattern 
      ? { 
          name: pattern.name, 
          pattern: pattern.pattern, 
          providerId: newRoute.providerId || defaultProvider,
          failoverProviderId: newRoute.failoverProviderId || failoverProvider || null,
          tenantId: selectedTenant.id,
        }
      : {
          name: newRoute.name,
          pattern: newRoute.pattern,
          providerId: newRoute.providerId,
          failoverProviderId: newRoute.failoverProviderId || null,
          tenantId: selectedTenant.id,
        }

    if (!routeData.name || !routeData.pattern || !routeData.providerId) {
      setMessage({ type: "error", text: "Name, pattern, and provider are required" })
      return
    }

    setSaving(true)
    try {
      const res = await fetch("/api/outbound-routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(routeData),
      })

      if (res.ok) {
        setMessage({ type: "success", text: "Route added successfully" })
        setNewRoute({ name: "", pattern: "", providerId: "", failoverProviderId: "" })
        setCustomPattern("")
        fetchData()
      } else {
        const error = await res.json()
        setMessage({ type: "error", text: error.error || "Failed to add route" })
      }
    } catch (error) {
      console.error("Error adding route:", error)
      setMessage({ type: "error", text: "Failed to add route" })
    } finally {
      setSaving(false)
    }
  }

  const deleteRoute = async (routeId: string) => {
    if (!confirm("Are you sure you want to delete this route?")) return
    
    setSaving(true)
    try {
      const res = await fetch(`/api/outbound-routes/${routeId}`, {
        method: "DELETE",
      })

      if (res.ok) {
        setMessage({ type: "success", text: "Route deleted successfully" })
        fetchData()
      } else {
        setMessage({ type: "error", text: "Failed to delete route" })
      }
    } catch (error) {
      console.error("Error deleting route:", error)
      setMessage({ type: "error", text: "Failed to delete route" })
    } finally {
      setSaving(false)
    }
  }

  const toggleRouteEnabled = async (route: OutboundRoute) => {
    try {
      const res = await fetch(`/api/outbound-routes/${route.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !route.enabled }),
      })

      if (res.ok) {
        fetchData()
      }
    } catch (error) {
      console.error("Error toggling route:", error)
    }
  }

  if (tenantLoading || loading) {
    return (
      <div className="p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 bg-slate-200 dark:bg-slate-700 rounded"></div>
          <div className="h-64 bg-slate-200 dark:bg-slate-700 rounded-xl"></div>
        </div>
      </div>
    )
  }

  if (!selectedTenant) {
    return (
      <div className="p-8">
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-6">
          <p className="text-amber-800 dark:text-amber-200">
            Please select a tenant to view settings.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
          <Settings className="h-7 w-7 text-blue-600" />
          Tenant Settings
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          Configure settings for {tenant?.name || selectedTenant.name}
        </p>
      </div>

      {/* Message */}
      {message && (
        <div className={`mb-6 p-4 rounded-lg flex items-center gap-3 ${
          message.type === "success" 
            ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200"
            : "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200"
        }`}>
          {message.type === "success" ? (
            <CheckCircle className="h-5 w-5" />
          ) : (
            <AlertCircle className="h-5 w-5" />
          )}
          {message.text}
        </div>
      )}

      {/* Outbound Routing Section */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="p-6 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Phone className="h-5 w-5 text-blue-600" />
            Outbound Routing
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Configure how outbound calls are routed through your SIP providers
          </p>
        </div>

        {/* Tabs */}
        <div className="border-b border-slate-200 dark:border-slate-800">
          <div className="flex">
            <button
              onClick={() => setActiveTab("simple")}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "simple"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Simple
            </button>
            <button
              onClick={() => setActiveTab("prefix")}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "prefix"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Prefix Rules
            </button>
            <button
              onClick={() => setActiveTab("advanced")}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "advanced"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Advanced
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* Simple Tab */}
          {activeTab === "simple" && (
            <div className="space-y-6">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Select a default provider for all outbound calls. If no specific route matches, calls will use this provider.
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Default Provider
                  </label>
                  <div className="relative">
                    <select
                      value={defaultProvider}
                      onChange={(e) => setDefaultProvider(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none pr-10"
                    >
                      <option value="">No default provider</option>
                      {providers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Failover Provider
                  </label>
                  <div className="relative">
                    <select
                      value={failoverProvider}
                      onChange={(e) => setFailoverProvider(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none pr-10"
                    >
                      <option value="">No failover</option>
                      {providers.filter(p => p.id !== defaultProvider).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Used if the primary provider fails (503, timeout)
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={saveDefaultProvider}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </div>
          )}

          {/* Prefix Rules Tab */}
          {activeTab === "prefix" && (
            <div className="space-y-6">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Add prefix-based routing rules for UK number patterns. Routes are checked in priority order.
              </p>

              {/* Existing Routes */}
              {routes.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Active Routes
                  </h3>
                  <div className="space-y-2">
                    {routes.map((route) => (
                      <div
                        key={route.id}
                        className={`flex items-center justify-between p-4 rounded-lg border ${
                          route.enabled
                            ? "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700"
                            : "bg-slate-100 dark:bg-slate-800/30 border-slate-200 dark:border-slate-700 opacity-60"
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <button
                            onClick={() => toggleRouteEnabled(route)}
                            className={`w-10 h-6 rounded-full transition-colors ${
                              route.enabled ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600"
                            }`}
                          >
                            <div className={`w-4 h-4 bg-white rounded-full transition-transform mx-1 ${
                              route.enabled ? "translate-x-4" : ""
                            }`} />
                          </button>
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white">
                              {route.name}
                            </p>
                            <p className="text-xs text-slate-500 font-mono">
                              {route.pattern}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right text-sm">
                            <p className="text-slate-700 dark:text-slate-300">
                              {route.provider.name}
                            </p>
                            {route.failoverProvider && (
                              <p className="text-xs text-slate-500">
                                <ArrowRightLeft className="h-3 w-3 inline mr-1" />
                                {route.failoverProvider.name}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => deleteRoute(route.id)}
                            className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Add Quick Routes */}
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Add UK Pattern
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {UK_PATTERNS.map((pattern) => {
                    const exists = routes.some(r => r.pattern === pattern.pattern)
                    return (
                      <button
                        key={pattern.pattern}
                        onClick={() => !exists && addRoute(pattern)}
                        disabled={exists || !defaultProvider}
                        className={`p-4 rounded-lg border text-left transition-colors ${
                          exists
                            ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 cursor-default"
                            : defaultProvider
                            ? "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer"
                            : "bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-50"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-slate-900 dark:text-white">
                            {pattern.name}
                          </p>
                          {exists ? (
                            <CheckCircle className="h-4 w-4 text-green-600" />
                          ) : (
                            <Plus className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {pattern.description}
                        </p>
                        <p className="text-xs font-mono text-slate-400 mt-1">
                          {pattern.pattern}
                        </p>
                      </button>
                    )
                  })}
                </div>
                {!defaultProvider && (
                  <p className="text-sm text-amber-600 dark:text-amber-400">
                    Select a default provider first to add routes.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Advanced Tab */}
          {activeTab === "advanced" && (
            <div className="space-y-6">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Create custom routing rules with regex patterns for advanced number matching.
              </p>

              {/* Add Custom Route Form */}
              <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 space-y-4">
                <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Add Custom Route
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-slate-600 dark:text-slate-400 mb-1">
                      Route Name
                    </label>
                    <input
                      type="text"
                      value={newRoute.name}
                      onChange={(e) => setNewRoute({ ...newRoute, name: e.target.value })}
                      placeholder="e.g., Emergency Services"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-slate-600 dark:text-slate-400 mb-1">
                      Regex Pattern
                    </label>
                    <input
                      type="text"
                      value={newRoute.pattern}
                      onChange={(e) => setNewRoute({ ...newRoute, pattern: e.target.value })}
                      placeholder="e.g., ^999$|^112$"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-slate-600 dark:text-slate-400 mb-1">
                      Provider
                    </label>
                    <div className="relative">
                      <select
                        value={newRoute.providerId}
                        onChange={(e) => setNewRoute({ ...newRoute, providerId: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none pr-10"
                      >
                        <option value="">Select provider</option>
                        {providers.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm text-slate-600 dark:text-slate-400 mb-1">
                      Failover Provider
                    </label>
                    <div className="relative">
                      <select
                        value={newRoute.failoverProviderId}
                        onChange={(e) => setNewRoute({ ...newRoute, failoverProviderId: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none pr-10"
                      >
                        <option value="">No failover</option>
                        {providers.filter(p => p.id !== newRoute.providerId).map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    </div>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => addRoute()}
                    disabled={saving || !newRoute.name || !newRoute.pattern || !newRoute.providerId}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    Add Route
                  </button>
                </div>
              </div>

              {/* All Routes Table */}
              {routes.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700">
                        <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                          Priority
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                          Name
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                          Pattern
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                          Provider
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                          Failover
                        </th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                          Status
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {routes.map((route, index) => (
                        <tr 
                          key={route.id}
                          className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="py-3 px-4 text-sm text-slate-900 dark:text-white">
                            {index + 1}
                          </td>
                          <td className="py-3 px-4 text-sm font-medium text-slate-900 dark:text-white">
                            {route.name}
                          </td>
                          <td className="py-3 px-4 text-sm font-mono text-slate-600 dark:text-slate-400">
                            {route.pattern}
                          </td>
                          <td className="py-3 px-4 text-sm text-slate-900 dark:text-white">
                            {route.provider.name}
                          </td>
                          <td className="py-3 px-4 text-sm text-slate-600 dark:text-slate-400">
                            {route.failoverProvider?.name || "-"}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              route.enabled
                                ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200"
                                : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                            }`}>
                              {route.enabled ? "Active" : "Disabled"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => toggleRouteEnabled(route)}
                              className="p-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white mr-2"
                              title={route.enabled ? "Disable" : "Enable"}
                            >
                              <RotateCcw className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => deleteRoute(route.id)}
                              className="p-1.5 text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Regex Help */}
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h4 className="text-sm font-medium text-blue-800 dark:text-blue-200 mb-2">
                  Regex Pattern Help
                </h4>
                <div className="text-sm text-blue-700 dark:text-blue-300 space-y-1">
                  <p><code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">^</code> - Start of number</p>
                  <p><code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">$</code> - End of number</p>
                  <p><code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">|</code> - OR (match either pattern)</p>
                  <p><code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">[0-9]</code> - Any digit</p>
                  <p><code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">+</code> - One or more of previous</p>
                  <p className="mt-2"><strong>Examples:</strong></p>
                  <p><code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">^999$</code> - Exact match 999</p>
                  <p><code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">^01onal41</code> - Numbers starting with 01onal41</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
