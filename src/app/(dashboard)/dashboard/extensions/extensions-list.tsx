"use client"

import { useState, useEffect } from "react"
import { Phone, Plus, Check, X, Trash2, Copy, Eye, EyeOff, Pencil, Voicemail, Wifi, WifiOff, Smartphone, Monitor, RefreshCw, Circle, PhoneForwarded, PhoneOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { VoicemailModal } from "@/components/voicemail-modal"
import { CallRoutingModal } from "@/components/call-routing-modal"

interface Extension {
  id: string
  extensionNumber: string
  name: string | null
  password: string
  callerIdName: string | null
  callerIdNumber: string | null
  enabled: boolean
  voicemailEnabled: boolean
  voicemailPin: string | null
  voicemailEmail: string | null
  voicemailAttach: boolean
  voicemailDelete: boolean
  voicemailGreeting: string | null
  recordingEnabled: boolean
  recordingMaskingAllowed: boolean
  // Call forwarding fields
  dndEnabled: boolean
  forwardBusyEnabled: boolean
  forwardBusyNumber: string | null
  forwardNoAnswerEnabled: boolean
  forwardNoAnswerNumber: string | null
  forwardNoAnswerTimeout: number
  forwardNotRegisteredEnabled: boolean
  forwardNotRegisteredNumber: string | null
  forwardCallerIdMode: string
  tenant: {
    id: string
    name: string
    domain: string
  }
}

interface Tenant {
  id: string
  name: string
  domain: string
}

interface Registration {
  extension: string
  domain: string
  contact: string
  agent: string
  status: string
  ip: string
  port: string
  expires: string
  pingStatus: string
  pingTime: string
}

interface Props {
  initialExtensions: Extension[]
  tenants: Tenant[]
  isSuperadmin: boolean
  userTenantId: string | null | undefined
  selectedTenantId?: string
}

export function ExtensionsList({ initialExtensions, tenants, isSuperadmin, userTenantId, selectedTenantId }: Props) {
  const [extensions, setExtensions] = useState(initialExtensions)
  const [showForm, setShowForm] = useState(false)
  const [editingExt, setEditingExt] = useState<Extension | null>(null)
  const [voicemailExt, setVoicemailExt] = useState<Extension | null>(null)
  const [recordingExt, setRecordingExt] = useState<Extension | null>(null)
  const [callRoutingExt, setCallRoutingExt] = useState<Extension | null>(null)
  const [registrations, setRegistrations] = useState<Record<string, Registration[]>>({})
  const [regLoading, setRegLoading] = useState(false)
  const activeTenantId = selectedTenantId || userTenantId || (tenants[0]?.id ?? "")
  const [formData, setFormData] = useState({
    extensionNumber: "",
    name: "",
    password: "",
    callerIdName: "",
    callerIdNumber: "",
    tenantId: activeTenantId,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({})
  const [expandedRegs, setExpandedRegs] = useState<Record<string, boolean>>({})

  // Fetch registrations
  async function fetchRegistrations() {
    setRegLoading(true)
    try {
      const res = await fetch("/api/registrations")
      if (res.ok) {
        const data = await res.json()
        setRegistrations(data.registrations || {})
      }
    } catch (error) {
      console.error("Failed to fetch registrations:", error)
    } finally {
      setRegLoading(false)
    }
  }

  // Fetch registrations on mount and every 10 seconds
  useEffect(() => {
    fetchRegistrations()
    const interval = setInterval(fetchRegistrations, 10000)
    return () => clearInterval(interval)
  }, [])

  function generatePassword() {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    let password = ""
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    setFormData({ ...formData, password })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const url = editingExt ? `/api/extensions/${editingExt.id}` : "/api/extensions"
      const method = editingExt ? "PATCH" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to save extension")
      }

      const extension = await res.json()
      
      if (editingExt) {
        setExtensions(extensions.map((ext) => (ext.id === extension.id ? extension : ext)))
      } else {
        setExtensions([...extensions, extension])
      }
      
      closeForm()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  function closeForm() {
    setShowForm(false)
    setEditingExt(null)
    setFormData({
      extensionNumber: "",
      name: "",
      password: "",
      callerIdName: "",
      callerIdNumber: "",
      tenantId: activeTenantId,
    })
    setError(null)
  }

  // Update extensions when initialExtensions change
  useEffect(() => {
    setExtensions(initialExtensions)
  }, [initialExtensions])

  function openEditForm(ext: Extension) {
    setEditingExt(ext)
    setFormData({
      extensionNumber: ext.extensionNumber,
      name: ext.name || "",
      password: ext.password,
      callerIdName: ext.callerIdName || "",
      callerIdNumber: ext.callerIdNumber || "",
      tenantId: ext.tenant.id,
    })
    setShowForm(true)
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this extension?")) {
      return
    }

    try {
      const res = await fetch(`/api/extensions/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete extension")
      setExtensions(extensions.filter((ext) => ext.id !== id))
    } catch (err) {
      alert("Failed to delete extension")
    }
  }

  async function handleToggle(id: string, enabled: boolean) {
    try {
      const res = await fetch(`/api/extensions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !enabled }),
      })
      if (!res.ok) throw new Error("Failed to update extension")
      const updated = await res.json()
      setExtensions(extensions.map((ext) => (ext.id === id ? updated : ext)))
    } catch (err) {
      alert("Failed to update extension")
    }
  }

  async function handleSaveVoicemail(id: string, settings: {
    voicemailEnabled: boolean
    voicemailPin: string | null
    voicemailEmail: string | null
    voicemailAttach: boolean
    voicemailDelete: boolean
    voicemailGreeting: string | null
  }) {
    const res = await fetch(`/api/extensions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    })
    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || "Failed to save voicemail settings")
    }
    const updated = await res.json()
    setExtensions(extensions.map((ext) => (ext.id === id ? updated : ext)))
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text)
  }

  function getDeviceIcon(agent: string) {
    const lowerAgent = agent.toLowerCase()
    if (lowerAgent.includes("osx") || lowerAgent.includes("windows") || lowerAgent.includes("ointer") || lowerAgent.includes("osoft")) {
      return Monitor
    }
    if (lowerAgent.includes("obi") || lowerAgent.includes("linphone") || lowerAgent.includes("grandstream") || lowerAgent.includes("yealink") || lowerAgent.includes("polycom") || lowerAgent.includes("cisco") || lowerAgent.includes("snom")) {
      return Phone
    }
    return Smartphone
  }

  function getShortAgent(agent: string) {
    // Extract meaningful part of user agent
    const parts = agent.split("/")
    if (parts.length > 0) {
      return parts[0].replace(/[_-]/g, " ").slice(0, 20)
    }
    return agent.slice(0, 20)
  }

  return (
    <div className="space-y-6">
      {/* Header with refresh button */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchRegistrations}
            disabled={regLoading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${regLoading ? "animate-spin" : ""}`} />
            Refresh Status
          </Button>
          <span className="text-sm text-slate-500">
            {Object.keys(registrations).length} registered
          </span>
        </div>
        <Button onClick={() => setShowForm(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Extension
        </Button>
      </div>

      {/* Create/Edit form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
              {editingExt ? "Edit Extension" : "Create New Extension"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              {isSuperadmin && (
                <div>
                  <Label htmlFor="tenantId">Tenant</Label>
                  <select
                    id="tenantId"
                    value={formData.tenantId}
                    onChange={(e) => setFormData({ ...formData, tenantId: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 py-1 text-sm dark:border-slate-700 dark:bg-slate-900"
                    required
                    disabled={!!editingExt}
                  >
                    {tenants.map((tenant) => (
                      <option key={tenant.id} value={tenant.id}>
                        {tenant.name} ({tenant.domain})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <Label htmlFor="extensionNumber">Extension Number</Label>
                <Input
                  id="extensionNumber"
                  value={formData.extensionNumber}
                  onChange={(e) => setFormData({ ...formData, extensionNumber: e.target.value.replace(/\D/g, "") })}
                  placeholder="1001"
                  required
                  disabled={!!editingExt}
                />
              </div>

              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="John Doe"
                />
              </div>

              <div>
                <Label htmlFor="password">SIP Password</Label>
                <div className="flex gap-2">
                  <Input
                    id="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="SIP registration password"
                    required
                  />
                  <Button type="button" variant="outline" onClick={generatePassword}>
                    Generate
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="callerIdName">Caller ID Name</Label>
                <Input
                  id="callerIdName"
                  value={formData.callerIdName}
                  onChange={(e) => setFormData({ ...formData, callerIdName: e.target.value })}
                  placeholder="John Doe"
                />
              </div>

              <div>
                <Label htmlFor="callerIdNumber">Caller ID Number</Label>
                <Input
                  id="callerIdNumber"
                  value={formData.callerIdNumber}
                  onChange={(e) => setFormData({ ...formData, callerIdNumber: e.target.value })}
                  placeholder="1001"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={closeForm}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? "Saving..." : editingExt ? "Save Changes" : "Create Extension"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Voicemail Modal */}
      {voicemailExt && (
        <VoicemailModal
          extension={voicemailExt}
          onClose={() => setVoicemailExt(null)}
          onSave={handleSaveVoicemail}
        />
      )}

      {/* Recording Settings Modal */}
      {recordingExt && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-md mx-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Circle className="h-5 w-5 fill-red-500 text-red-500" />
              Call Recording Settings
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Extension: <span className="font-medium">{recordingExt.extensionNumber}</span>
              {recordingExt.name && <span> ({recordingExt.name})</span>}
            </p>
            
            <div className="space-y-4">
              <label className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg cursor-pointer">
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">Enable Recording</div>
                  <div className="text-xs text-slate-500">Record all calls for this extension (MP3)</div>
                </div>
                <input
                  type="checkbox"
                  checked={recordingExt.recordingEnabled}
                  onChange={async (e) => {
                    const enabled = e.target.checked
                    try {
                      const res = await fetch(`/api/extensions/${recordingExt.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ recordingEnabled: enabled }),
                      })
                      if (res.ok) {
                        const updated = await res.json()
                        setExtensions(extensions.map((ext) => (ext.id === recordingExt.id ? updated : ext)))
                        setRecordingExt(updated)
                      }
                    } catch (err) {
                      console.error("Failed to update recording:", err)
                    }
                  }}
                  className="h-5 w-5 rounded text-blue-600"
                />
              </label>

              <label className={`flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg cursor-pointer ${!recordingExt.recordingEnabled ? "opacity-50" : ""}`}>
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">Allow Call Masking</div>
                  <div className="text-xs text-slate-500">
                    User can press <code className="bg-slate-200 dark:bg-slate-700 px-1 rounded">*5</code> to pause recording,{" "}
                    <code className="bg-slate-200 dark:bg-slate-700 px-1 rounded">*6</code> to resume
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={recordingExt.recordingMaskingAllowed}
                  disabled={!recordingExt.recordingEnabled}
                  onChange={async (e) => {
                    const allowed = e.target.checked
                    try {
                      const res = await fetch(`/api/extensions/${recordingExt.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ recordingMaskingAllowed: allowed }),
                      })
                      if (res.ok) {
                        const updated = await res.json()
                        setExtensions(extensions.map((ext) => (ext.id === recordingExt.id ? updated : ext)))
                        setRecordingExt(updated)
                      }
                    } catch (err) {
                      console.error("Failed to update masking:", err)
                    }
                  }}
                  className="h-5 w-5 rounded text-blue-600"
                />
              </label>

              {recordingExt.recordingEnabled && (
                <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                  <div className="text-sm text-amber-800 dark:text-amber-200">
                    <strong>Note:</strong> Recordings are saved in MP3 format to{" "}
                    <code className="bg-amber-100 dark:bg-amber-900/40 px-1 rounded text-xs">/var/recordings/</code>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-4 mt-4 border-t border-slate-200 dark:border-slate-700">
              <Button onClick={() => setRecordingExt(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Call Routing Modal */}
      {callRoutingExt && (
        <CallRoutingModal
          extension={callRoutingExt}
          isOpen={!!callRoutingExt}
          onClose={() => setCallRoutingExt(null)}
          onSave={async () => {
            // Refresh extension data
            try {
              const res = await fetch(`/api/extensions?tenantId=${activeTenantId}`)
              if (res.ok) {
                const data = await res.json()
                setExtensions(data)
              }
            } catch (err) {
              console.error("Failed to refresh extensions:", err)
            }
          }}
        />
      )}

      {/* Extensions list */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Extension
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Name
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Registration
              </th>
              {isSuperadmin && (
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Tenant
                </th>
              )}
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Password
              </th>
              <th className="px-4 py-3 text-center text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Rec
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {extensions.map((ext) => {
              const extRegs = registrations[ext.extensionNumber] || []
              const isRegistered = extRegs.length > 0
              const hasMultiple = extRegs.length > 1
              const isExpanded = expandedRegs[ext.extensionNumber]

              return (
                <tr key={ext.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${isRegistered ? "bg-emerald-100 dark:bg-emerald-900/30" : "bg-slate-100 dark:bg-slate-800"}`}>
                        {isRegistered ? (
                          <Wifi className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <WifiOff className="h-5 w-5 text-slate-400" />
                        )}
                      </div>
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">
                          {ext.extensionNumber}
                        </div>
                        <div className="text-xs text-slate-500">
                          {ext.callerIdName || ext.extensionNumber}@{ext.tenant.domain}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <span className="text-sm text-slate-900 dark:text-white">
                      {ext.name || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    {isRegistered ? (
                      <div className="space-y-1">
                        {extRegs.slice(0, isExpanded ? undefined : 1).map((reg, idx) => {
                          const DeviceIcon = getDeviceIcon(reg.agent)
                          return (
                            <div key={idx} className="flex items-center gap-2 text-xs">
                              <DeviceIcon className="h-3.5 w-3.5 text-slate-400" />
                              <span className="text-slate-600 dark:text-slate-400" title={reg.agent}>
                                {getShortAgent(reg.agent)}
                              </span>
                              <span className="text-slate-400">•</span>
                              <span className="text-cyan-600 dark:text-cyan-400 font-mono">
                                {reg.ip}
                              </span>
                              {reg.pingStatus === "Reachable" && (
                                <span className="text-emerald-500">✓</span>
                              )}
                            </div>
                          )
                        })}
                        {hasMultiple && (
                          <button
                            onClick={() => setExpandedRegs({ ...expandedRegs, [ext.extensionNumber]: !isExpanded })}
                            className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            {isExpanded ? "Show less" : `+${extRegs.length - 1} more`}
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Not registered</span>
                    )}
                  </td>
                  {isSuperadmin && (
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        {ext.tenant.name}
                      </span>
                    </td>
                  )}
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <code className="text-xs text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                        {showPasswords[ext.id] ? ext.password : "••••••••"}
                      </code>
                      <button
                        onClick={() => setShowPasswords({ ...showPasswords, [ext.id]: !showPasswords[ext.id] })}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                      >
                        {showPasswords[ext.id] ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        onClick={() => copyToClipboard(ext.password)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-center">
                    {ext.recordingEnabled ? (
                      <button
                        onClick={() => setRecordingExt(ext)}
                        className="inline-flex items-center justify-center"
                        title={`Recording ON${ext.recordingMaskingAllowed ? " (Masking allowed)" : ""}`}
                      >
                        <Circle className="h-3 w-3 fill-red-500 text-red-500 animate-pulse" />
                      </button>
                    ) : (
                      <button
                        onClick={() => setRecordingExt(ext)}
                        className="inline-flex items-center justify-center text-slate-300 dark:text-slate-600 hover:text-slate-400"
                        title="Recording OFF"
                      >
                        <Circle className="h-3 w-3" />
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleToggle(ext.id, ext.enabled)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                          ext.enabled
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        {ext.enabled ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                        {ext.enabled ? "On" : "Off"}
                      </button>
                      {ext.voicemailEnabled && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400">
                          <Voicemail className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setCallRoutingExt(ext)}
                        title="Call Routing Settings"
                        className={`h-8 w-8 ${
                          ext.dndEnabled || ext.forwardBusyEnabled || ext.forwardNoAnswerEnabled || ext.forwardNotRegisteredEnabled
                            ? "text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/20"
                            : "text-slate-400 hover:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        {ext.dndEnabled ? (
                          <PhoneOff className="h-4 w-4 text-red-500" />
                        ) : (
                          <PhoneForwarded className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setVoicemailExt(ext)}
                        title="Voicemail Settings"
                        className="h-8 w-8 text-violet-600 hover:text-violet-700 hover:bg-violet-50 dark:text-violet-400 dark:hover:bg-violet-900/20"
                      >
                        <Voicemail className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditForm(ext)}
                        title="Edit Extension"
                        className="h-8 w-8"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                        onClick={() => handleDelete(ext.id)}
                        title="Delete Extension"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {extensions.length === 0 && (
              <tr>
                <td colSpan={isSuperadmin ? 8 : 7} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400">
                  No extensions found. Create one to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* SIP Configuration Info */}
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 p-6">
        <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
          SIP Configuration
        </h3>
        <p className="text-sm text-blue-800 dark:text-blue-200 mb-4">
          Use these settings to configure your SIP phone or softphone:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-blue-600 dark:text-blue-400 font-medium">SIP Server:</span>
            <code className="ml-2 bg-white dark:bg-slate-800 px-2 py-1 rounded">
              {typeof window !== "undefined" ? window.location.hostname : "your-server.com"}
            </code>
          </div>
          <div>
            <span className="text-blue-600 dark:text-blue-400 font-medium">Port:</span>
            <code className="ml-2 bg-white dark:bg-slate-800 px-2 py-1 rounded">5060</code>
          </div>
          <div>
            <span className="text-blue-600 dark:text-blue-400 font-medium">Username:</span>
            <code className="ml-2 bg-white dark:bg-slate-800 px-2 py-1 rounded">extension (e.g., 1001)</code>
          </div>
          <div>
            <span className="text-blue-600 dark:text-blue-400 font-medium">Domain:</span>
            <code className="ml-2 bg-white dark:bg-slate-800 px-2 py-1 rounded">default</code>
          </div>
        </div>
      </div>
    </div>
  )
}
