"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { 
  Server, Plus, Pencil, Trash2, RefreshCw, CheckCircle, XCircle, 
  X, AlertTriangle, Phone, Wifi, WifiOff
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface SipProvider {
  id: string
  name: string
  description: string | null
  registerEnabled: boolean
  proxy: string
  port: number
  transport: string
  username: string | null
  password: string | null
  realm: string | null
  fromUser: string | null
  fromDomain: string | null
  expireSeconds: number
  retrySeconds: number
  pingSeconds: number | null
  callerIdInFrom: boolean
  cidType: string
  context: string
  channels: number
  enabled: boolean
  gatewayStatus?: string
  gatewayState?: string
}

const TRANSPORT_OPTIONS = [
  { value: "udp", label: "UDP" },
  { value: "tcp", label: "TCP" },
  { value: "tls", label: "TLS" },
]

const CID_TYPE_OPTIONS = [
  { value: "rpid", label: "Remote-Party-ID (RPID)" },
  { value: "pid", label: "P-Asserted-Identity (PID)" },
  { value: "none", label: "None" },
]

export default function ProvidersPage() {
  const { data: session } = useSession()
  
  const [providers, setProviders] = useState<SipProvider[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  
  // Modal state
  const [showModal, setShowModal] = useState(false)
  const [editingProvider, setEditingProvider] = useState<SipProvider | null>(null)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<"basic" | "auth" | "advanced">("basic")

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    registerEnabled: true,
    proxy: "",
    port: 5060,
    transport: "udp",
    username: "",
    password: "",
    realm: "",
    fromUser: "",
    fromDomain: "",
    expireSeconds: 3600,
    retrySeconds: 30,
    pingSeconds: "",
    callerIdInFrom: false,
    cidType: "rpid",
    context: "public",
    channels: 0,
  })

  const isSuperadmin = session?.user?.role === "superadmin"

  const loadProviders = useCallback(async () => {
    if (!isSuperadmin) return
    
    setLoading(true)
    try {
      const res = await fetch("/api/providers")
      if (res.ok) {
        const data = await res.json()
        setProviders(data)
      }
    } catch (error) {
      console.error("Failed to load providers:", error)
    } finally {
      setLoading(false)
    }
  }, [isSuperadmin])

  useEffect(() => {
    loadProviders()
  }, [loadProviders])

  async function refreshStatuses() {
    setRefreshing(true)
    await loadProviders()
    setRefreshing(false)
  }

  function openCreateModal() {
    setEditingProvider(null)
    setFormData({
      name: "",
      description: "",
      registerEnabled: true,
      proxy: "",
      port: 5060,
      transport: "udp",
      username: "",
      password: "",
      realm: "",
      fromUser: "",
      fromDomain: "",
      expireSeconds: 3600,
      retrySeconds: 30,
      pingSeconds: "",
      callerIdInFrom: false,
      cidType: "rpid",
      context: "public",
      channels: 0,
    })
    setActiveTab("basic")
    setShowModal(true)
  }

  function openEditModal(provider: SipProvider) {
    setEditingProvider(provider)
    setFormData({
      name: provider.name,
      description: provider.description || "",
      registerEnabled: provider.registerEnabled,
      proxy: provider.proxy,
      port: provider.port,
      transport: provider.transport,
      username: provider.username || "",
      password: provider.password || "",
      realm: provider.realm || "",
      fromUser: provider.fromUser || "",
      fromDomain: provider.fromDomain || "",
      expireSeconds: provider.expireSeconds,
      retrySeconds: provider.retrySeconds,
      pingSeconds: provider.pingSeconds?.toString() || "",
      callerIdInFrom: provider.callerIdInFrom,
      cidType: provider.cidType,
      context: provider.context,
      channels: provider.channels,
    })
    setActiveTab("basic")
    setShowModal(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)

    try {
      const url = editingProvider
        ? `/api/providers/${editingProvider.id}`
        : "/api/providers"
      
      const method = editingProvider ? "PATCH" : "POST"
      
      const body = {
        name: formData.name,
        description: formData.description || null,
        registerEnabled: formData.registerEnabled,
        proxy: formData.proxy,
        port: formData.port,
        transport: formData.transport,
        username: formData.username || null,
        password: formData.password || null,
        realm: formData.realm || null,
        fromUser: formData.fromUser || null,
        fromDomain: formData.fromDomain || null,
        expireSeconds: formData.expireSeconds,
        retrySeconds: formData.retrySeconds,
        pingSeconds: formData.pingSeconds ? parseInt(formData.pingSeconds) : null,
        callerIdInFrom: formData.callerIdInFrom,
        cidType: formData.cidType,
        context: formData.context,
        channels: formData.channels,
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        setShowModal(false)
        loadProviders()
      } else {
        const data = await res.json()
        alert(data.error || "Failed to save")
      }
    } catch (error) {
      alert("Failed to save provider")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this provider? This will remove the gateway from FreeSWITCH.")) return

    try {
      const res = await fetch(`/api/providers/${id}`, { method: "DELETE" })
      if (res.ok) {
        loadProviders()
      } else {
        alert("Failed to delete")
      }
    } catch (error) {
      alert("Failed to delete")
    }
  }

  async function handleToggleEnabled(provider: SipProvider) {
    try {
      const res = await fetch(`/api/providers/${provider.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !provider.enabled }),
      })
      if (res.ok) {
        loadProviders()
      }
    } catch (error) {
      console.error("Failed to toggle:", error)
    }
  }

  function getStatusBadge(provider: SipProvider) {
    if (!provider.enabled) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-500">
          <WifiOff className="h-3 w-3" />
          Disabled
        </span>
      )
    }

    switch (provider.gatewayStatus) {
      case "UP":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
            <Wifi className="h-3 w-3" />
            {provider.gatewayState === "REGED" ? "Registered" : "Connected"}
          </span>
        )
      case "DOWN":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
            <WifiOff className="h-3 w-3" />
            Down
          </span>
        )
      case "TRYING":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            <RefreshCw className="h-3 w-3 animate-spin" />
            Connecting
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-500">
            <AlertTriangle className="h-3 w-3" />
            Unknown
          </span>
        )
    }
  }

  if (!isSuperadmin) {
    return (
      <div className="p-8">
        <div className="text-center py-12">
          <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Access Denied</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-2">
            Only superadmins can manage SIP providers.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
            <Server className="h-7 w-7 text-violet-600" />
            SIP Providers
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Manage SIP trunk connections for inbound and outbound calling
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={refreshStatuses} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4 mr-2" />
            Add Provider
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-violet-100 dark:bg-violet-900/30">
              <Server className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Total Providers</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{providers.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
              <Wifi className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Connected</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {providers.filter(p => p.gatewayStatus === "UP").length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <Phone className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Registered</p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {providers.filter(p => p.registerEnabled && p.enabled).length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900/30">
              <WifiOff className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Down/Disabled</p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                {providers.filter(p => !p.enabled || p.gatewayStatus === "DOWN").length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Provider
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Server
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Enabled
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <div className="animate-spin h-8 w-8 border-4 border-violet-600 border-t-transparent rounded-full mx-auto"></div>
                    <p className="text-slate-500 mt-4">Loading providers...</p>
                  </td>
                </tr>
              ) : providers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <Server className="h-12 w-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                    <p className="text-slate-500 dark:text-slate-400">No SIP providers configured</p>
                    <Button variant="outline" className="mt-4" onClick={openCreateModal}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add First Provider
                    </Button>
                  </td>
                </tr>
              ) : (
                providers.map((provider) => (
                  <tr key={provider.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3">
                      <div>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {provider.name}
                        </span>
                        {provider.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {provider.description}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        provider.registerEnabled
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                      }`}>
                        {provider.registerEnabled ? "Registered" : "IP Auth"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm">
                        <span className="text-slate-900 dark:text-white">{provider.proxy}</span>
                        <span className="text-slate-400">:{provider.port}</span>
                        <span className="text-xs text-slate-500 ml-1">({provider.transport.toUpperCase()})</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {getStatusBadge(provider)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleToggleEnabled(provider)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                          provider.enabled
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-500"
                        }`}
                      >
                        {provider.enabled ? (
                          <>
                            <CheckCircle className="h-3 w-3" />
                            On
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3 w-3" />
                            Off
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEditModal(provider)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                          onClick={() => handleDelete(provider.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 overflow-y-auto py-8">
          <div className="bg-white dark:bg-slate-900 rounded-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {editingProvider ? "Edit Provider" : "Add SIP Provider"}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setActiveTab("basic")}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === "basic"
                    ? "text-violet-600 border-b-2 border-violet-600"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                Basic Settings
              </button>
              <button
                onClick={() => setActiveTab("auth")}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === "auth"
                    ? "text-violet-600 border-b-2 border-violet-600"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                Authentication
              </button>
              <button
                onClick={() => setActiveTab("advanced")}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === "advanced"
                    ? "text-violet-600 border-b-2 border-violet-600"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                Advanced
              </button>
            </div>

            {/* Modal Content */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
              <div className="p-6 space-y-4">
                {/* Basic Tab */}
                {activeTab === "basic" && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label>Gateway Name *</Label>
                        <Input
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          placeholder="my-provider"
                          required
                          disabled={!!editingProvider}
                        />
                        <p className="text-xs text-slate-500 mt-1">Unique identifier for this gateway</p>
                      </div>
                      <div>
                        <Label>Description</Label>
                        <Input
                          value={formData.description}
                          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                          placeholder="My VoIP Provider"
                        />
                      </div>
                    </div>

                    <div>
                      <Label>Trunk Type</Label>
                      <div className="flex gap-4 mt-2">
                        <label className="flex items-center gap-2">
                          <input
                            type="radio"
                            checked={formData.registerEnabled}
                            onChange={() => setFormData({ ...formData, registerEnabled: true })}
                            className="text-violet-600"
                          />
                          <span className="text-sm text-slate-700 dark:text-slate-300">
                            Registered Trunk
                          </span>
                        </label>
                        <label className="flex items-center gap-2">
                          <input
                            type="radio"
                            checked={!formData.registerEnabled}
                            onChange={() => setFormData({ ...formData, registerEnabled: false })}
                            className="text-violet-600"
                          />
                          <span className="text-sm text-slate-700 dark:text-slate-300">
                            IP Auth (No Registration)
                          </span>
                        </label>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {formData.registerEnabled 
                          ? "Requires username/password authentication with the provider"
                          : "Provider authenticates by IP address, no registration required"}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="col-span-2">
                        <Label>SIP Server/Proxy *</Label>
                        <Input
                          value={formData.proxy}
                          onChange={(e) => setFormData({ ...formData, proxy: e.target.value })}
                          placeholder="sip.provider.com"
                          required
                        />
                      </div>
                      <div>
                        <Label>Port</Label>
                        <Input
                          type="number"
                          value={formData.port}
                          onChange={(e) => setFormData({ ...formData, port: parseInt(e.target.value) || 5060 })}
                          placeholder="5060"
                        />
                      </div>
                    </div>

                    <div>
                      <Label>Transport</Label>
                      <select
                        value={formData.transport}
                        onChange={(e) => setFormData({ ...formData, transport: e.target.value })}
                        className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                      >
                        {TRANSPORT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {/* Auth Tab */}
                {activeTab === "auth" && (
                  <>
                    {formData.registerEnabled ? (
                      <>
                        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800 mb-4">
                          <p className="text-sm text-blue-700 dark:text-blue-400">
                            This is a registered trunk. Enter the credentials provided by your SIP provider.
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label>Username *</Label>
                            <Input
                              value={formData.username}
                              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                              placeholder="username"
                            />
                          </div>
                          <div>
                            <Label>Password *</Label>
                            <Input
                              type="password"
                              value={formData.password}
                              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                              placeholder="••••••••"
                            />
                          </div>
                        </div>

                        <div>
                          <Label>Auth Realm (Optional)</Label>
                          <Input
                            value={formData.realm}
                            onChange={(e) => setFormData({ ...formData, realm: e.target.value })}
                            placeholder="Same as proxy if blank"
                          />
                          <p className="text-xs text-slate-500 mt-1">
                            Authentication domain - leave blank to use server address
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                        <p className="text-sm text-amber-700 dark:text-amber-400">
                          This is an IP-authenticated trunk. No credentials are required - authentication is based on your server&apos;s IP address.
                        </p>
                      </div>
                    )}

                    <div className="border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
                      <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                        From Header Settings
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>From User</Label>
                          <Input
                            value={formData.fromUser}
                            onChange={(e) => setFormData({ ...formData, fromUser: e.target.value })}
                            placeholder="Same as username if blank"
                          />
                        </div>
                        <div>
                          <Label>From Domain</Label>
                          <Input
                            value={formData.fromDomain}
                            onChange={(e) => setFormData({ ...formData, fromDomain: e.target.value })}
                            placeholder="Same as realm if blank"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* Advanced Tab */}
                {activeTab === "advanced" && (
                  <>
                    {formData.registerEnabled && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>Registration Expire (seconds)</Label>
                          <Input
                            type="number"
                            value={formData.expireSeconds}
                            onChange={(e) => setFormData({ ...formData, expireSeconds: parseInt(e.target.value) || 3600 })}
                            placeholder="3600"
                          />
                        </div>
                        <div>
                          <Label>Retry Interval (seconds)</Label>
                          <Input
                            type="number"
                            value={formData.retrySeconds}
                            onChange={(e) => setFormData({ ...formData, retrySeconds: parseInt(e.target.value) || 30 })}
                            placeholder="30"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <Label>Ping/Keepalive Interval (seconds)</Label>
                      <Input
                        type="number"
                        value={formData.pingSeconds}
                        onChange={(e) => setFormData({ ...formData, pingSeconds: e.target.value })}
                        placeholder="Leave empty to disable"
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        Send OPTIONS ping every X seconds to keep connection alive
                      </p>
                    </div>

                    <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                      <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                        Caller ID Settings
                      </h3>
                      
                      <div className="space-y-3">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={formData.callerIdInFrom}
                            onChange={(e) => setFormData({ ...formData, callerIdInFrom: e.target.checked })}
                            className="rounded border-slate-300"
                          />
                          <span className="text-sm text-slate-700 dark:text-slate-300">
                            Use caller ID in From header for outbound calls
                          </span>
                        </label>

                        <div>
                          <Label>Caller ID Type (P-Header)</Label>
                          <select
                            value={formData.cidType}
                            onChange={(e) => setFormData({ ...formData, cidType: e.target.value })}
                            className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                          >
                            {CID_TYPE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                      <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                        Inbound Settings
                      </h3>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>Inbound Context</Label>
                          <Input
                            value={formData.context}
                            onChange={(e) => setFormData({ ...formData, context: e.target.value })}
                            placeholder="public"
                          />
                          <p className="text-xs text-slate-500 mt-1">FreeSWITCH dialplan context for inbound calls</p>
                        </div>
                        <div>
                          <Label>Max Channels</Label>
                          <Input
                            type="number"
                            value={formData.channels}
                            onChange={(e) => setFormData({ ...formData, channels: parseInt(e.target.value) || 0 })}
                            placeholder="0 = unlimited"
                          />
                          <p className="text-xs text-slate-500 mt-1">0 for unlimited concurrent calls</p>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex gap-2 p-6 border-t border-slate-200 dark:border-slate-700">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={saving}>
                  {saving ? "Saving..." : editingProvider ? "Update Provider" : "Create Provider"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}


