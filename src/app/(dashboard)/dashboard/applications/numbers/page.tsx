"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { useTenant } from "@/lib/tenant-context"
import { 
  Hash, Plus, Pencil, Trash2, Upload, Phone, 
  ArrowRight, CheckCircle, XCircle, X, Search, Clock, GitBranch
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface TimeCondition {
  id: string
  name: string
  currentlyInHours?: boolean
}

interface CallFlow {
  id: string
  name: string
  enabled: boolean
}

interface PhoneNumber {
  id: string
  number: string
  name: string | null
  description: string | null
  callerIdPrefix: string | null
  callerIdName: string | null
  routeType: string
  routeDestination: string | null
  timeConditionId: string | null
  timeCondition: TimeCondition | null
  callFlowId: string | null
  callFlow: CallFlow | null
  enabled: boolean
  tenant: { id: string; name: string } | null
}

export default function NumberManagerPage() {
  const { data: session } = useSession()
  const { selectedTenant } = useTenant()
  
  const [phoneNumbers, setPhoneNumbers] = useState<PhoneNumber[]>([])
  const [timeConditions, setTimeConditions] = useState<TimeCondition[]>([])
  const [callFlows, setCallFlows] = useState<CallFlow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  
  // Modal state
  const [showModal, setShowModal] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [editingNumber, setEditingNumber] = useState<PhoneNumber | null>(null)
  const [saving, setSaving] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    number: "",
    name: "",
    description: "",
    callerIdPrefix: "",
    callerIdName: "",
    routeType: "extension",
    routeDestination: "",
    timeConditionId: "",
    callFlowId: "",
  })

  // Import state
  const [importText, setImportText] = useState("")
  const [importResults, setImportResults] = useState<{ created: number; errors: { number: string; error: string }[] } | null>(null)

  const isSuperadmin = session?.user?.role === "superadmin"
  const userTenantId = session?.user?.tenantId

  const loadPhoneNumbers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (isSuperadmin && selectedTenant) {
        params.set("tenantId", selectedTenant.id)
      } else if (userTenantId) {
        params.set("tenantId", userTenantId)
      }

      const res = await fetch(`/api/phone-numbers?${params.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setPhoneNumbers(data)
      }
    } catch (error) {
      console.error("Failed to load phone numbers:", error)
    } finally {
      setLoading(false)
    }
  }, [isSuperadmin, selectedTenant, userTenantId])

  const loadTimeConditions = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (isSuperadmin && selectedTenant) {
        params.set("tenantId", selectedTenant.id)
      } else if (userTenantId) {
        params.set("tenantId", userTenantId)
      }

      const res = await fetch(`/api/time-conditions?${params.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setTimeConditions(data)
      }
    } catch (error) {
      console.error("Failed to load time conditions:", error)
    }
  }, [isSuperadmin, selectedTenant, userTenantId])

  const loadCallFlows = useCallback(async () => {
    try {
      const res = await fetch(`/api/call-flows`)
      if (res.ok) {
        const data = await res.json()
        setCallFlows(data)
      }
    } catch (error) {
      console.error("Failed to load call flows:", error)
    }
  }, [])

  useEffect(() => {
    loadPhoneNumbers()
    loadTimeConditions()
    loadCallFlows()
  }, [loadPhoneNumbers, loadTimeConditions, loadCallFlows])

  function openCreateModal() {
    setEditingNumber(null)
    setFormData({
      number: "",
      name: "",
      description: "",
      callerIdPrefix: "",
      callerIdName: "",
      routeType: "extension",
      routeDestination: "",
      timeConditionId: "",
      callFlowId: "",
    })
    setShowModal(true)
  }

  function openEditModal(phoneNumber: PhoneNumber) {
    setEditingNumber(phoneNumber)
    setFormData({
      number: phoneNumber.number,
      name: phoneNumber.name || "",
      description: phoneNumber.description || "",
      callerIdPrefix: phoneNumber.callerIdPrefix || "",
      callerIdName: phoneNumber.callerIdName || "",
      routeType: phoneNumber.routeType,
      routeDestination: phoneNumber.routeDestination || "",
      timeConditionId: phoneNumber.timeConditionId || "",
      callFlowId: phoneNumber.callFlowId || "",
    })
    setShowModal(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)

    try {
      const url = editingNumber
        ? `/api/phone-numbers/${editingNumber.id}`
        : "/api/phone-numbers"
      
      const method = editingNumber ? "PATCH" : "POST"
      
      const body: Record<string, string | null> = {
        name: formData.name || "",
        description: formData.description || "",
        callerIdPrefix: formData.callerIdPrefix || "",
        callerIdName: formData.callerIdName || "",
        routeType: formData.routeType,
        routeDestination: formData.routeDestination || "",
        timeConditionId: formData.timeConditionId || null,
        callFlowId: formData.callFlowId || null,
      }

      if (!editingNumber) {
        body.number = formData.number
        if (isSuperadmin && selectedTenant) {
          body.tenantId = selectedTenant.id
        }
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        setShowModal(false)
        loadPhoneNumbers()
      } else {
        const data = await res.json()
        alert(data.error || "Failed to save")
      }
    } catch (error) {
      alert("Failed to save phone number")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this number?")) return

    try {
      const res = await fetch(`/api/phone-numbers/${id}`, { method: "DELETE" })
      if (res.ok) {
        loadPhoneNumbers()
      } else {
        alert("Failed to delete")
      }
    } catch (error) {
      alert("Failed to delete")
    }
  }

  async function handleToggleEnabled(phoneNumber: PhoneNumber) {
    try {
      const res = await fetch(`/api/phone-numbers/${phoneNumber.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !phoneNumber.enabled }),
      })
      if (res.ok) {
        loadPhoneNumbers()
      }
    } catch (error) {
      console.error("Failed to toggle:", error)
    }
  }

  async function handleImport() {
    if (!importText.trim()) return
    setSaving(true)
    setImportResults(null)

    try {
      // Parse CSV-like input (number,name per line)
      const lines = importText.trim().split("\n")
      const bulk = lines.map((line) => {
        const parts = line.split(",").map((p) => p.trim())
        return {
          number: parts[0],
          name: parts[1] || "",
        }
      }).filter((item) => item.number)

      const body: Record<string, unknown> = { bulk }
      if (isSuperadmin && selectedTenant) {
        body.tenantId = selectedTenant.id
      }

      const res = await fetch("/api/phone-numbers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        const data = await res.json()
        setImportResults({ created: data.created, errors: data.errors })
        loadPhoneNumbers()
      } else {
        alert("Import failed")
      }
    } catch (error) {
      alert("Import failed")
    } finally {
      setSaving(false)
    }
  }

  const filteredNumbers = phoneNumbers.filter((pn) => {
    if (!search) return true
    const searchLower = search.toLowerCase()
    return (
      pn.number.toLowerCase().includes(searchLower) ||
      pn.name?.toLowerCase().includes(searchLower) ||
      pn.routeDestination?.toLowerCase().includes(searchLower)
    )
  })

  function getRouteDisplay(pn: PhoneNumber) {
    if (pn.timeCondition) {
      return {
        label: "Time",
        className: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
        destination: pn.timeCondition.name,
      }
    }
    if (pn.routeType === "call_flow" && pn.callFlow) {
      return {
        label: "Flow",
        className: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
        destination: pn.callFlow.name,
      }
    }
    if (pn.routeType === "extension") {
      return {
        label: "Ext",
        className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
        destination: pn.routeDestination || "Not set",
      }
    }
    if (pn.routeType === "forward") {
      return {
        label: "Fwd",
        className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
        destination: pn.routeDestination || "Not set",
      }
    }
    if (pn.routeType === "ivr") {
      return {
        label: "IVR",
        className: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400",
        destination: pn.routeDestination || "Not set",
      }
    }
    if (pn.routeType === "voicemail") {
      return {
        label: "VM",
        className: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
        destination: pn.routeDestination || "Not set",
      }
    }
    return {
      label: pn.routeType,
      className: "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400",
      destination: pn.routeDestination || "Not set",
    }
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
            <Hash className="h-7 w-7 text-teal-600" />
            Number Manager
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Manage inbound phone numbers and routing
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowImportModal(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Import
          </Button>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4 mr-2" />
            Add Number
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-teal-100 dark:bg-teal-900/30">
              <Hash className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Total Numbers</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{phoneNumbers.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
              <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Active</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {phoneNumbers.filter((pn) => pn.enabled).length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <ArrowRight className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Routed</p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {phoneNumbers.filter((pn) => pn.routeDestination).length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
              <Clock className="h-5 w-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Time Based</p>
              <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                {phoneNumbers.filter((pn) => pn.timeConditionId).length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
              <GitBranch className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Call Flows</p>
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {phoneNumbers.filter((pn) => pn.callFlowId).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="mb-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search numbers..."
            className="pl-10"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Number
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Caller ID Prefix
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Route
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Status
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
                    <div className="animate-spin h-8 w-8 border-4 border-teal-600 border-t-transparent rounded-full mx-auto"></div>
                    <p className="text-slate-500 mt-4">Loading numbers...</p>
                  </td>
                </tr>
              ) : filteredNumbers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <Hash className="h-12 w-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                    <p className="text-slate-500 dark:text-slate-400">No phone numbers found</p>
                    <Button variant="outline" className="mt-4" onClick={openCreateModal}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add First Number
                    </Button>
                  </td>
                </tr>
              ) : (
                filteredNumbers.map((phoneNumber) => {
                  const route = getRouteDisplay(phoneNumber)
                  return (
                    <tr key={phoneNumber.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-teal-500" />
                          <span className="font-mono text-sm font-medium text-slate-900 dark:text-white">
                            {phoneNumber.number}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                        {phoneNumber.name || "-"}
                      </td>
                      <td className="px-4 py-3">
                        {phoneNumber.callerIdPrefix ? (
                          <span className="text-xs bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400 px-2 py-0.5 rounded">
                            {phoneNumber.callerIdPrefix}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 text-sm">
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${route.className}`}>
                            {route.label}
                          </span>
                          <span className="text-slate-700 dark:text-slate-300">
                            {route.destination}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleToggleEnabled(phoneNumber)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                            phoneNumber.enabled
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-500"
                          }`}
                        >
                          {phoneNumber.enabled ? (
                            <>
                              <CheckCircle className="h-3 w-3" />
                              Active
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3 w-3" />
                              Disabled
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
                            onClick={() => openEditModal(phoneNumber)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={() => handleDelete(phoneNumber.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 overflow-y-auto py-8">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-lg mx-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {editingNumber ? "Edit Number" : "Add Number"}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Phone Number *</Label>
                <Input
                  value={formData.number}
                  onChange={(e) => setFormData({ ...formData, number: e.target.value })}
                  placeholder="+441234567890"
                  disabled={!!editingNumber}
                  required
                />
              </div>

              <div>
                <Label>Friendly Name</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Main Line"
                />
              </div>

              <div>
                <Label>Description</Label>
                <Input
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Reception desk line"
                />
              </div>

              <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                  Caller ID Settings
                </h3>
                <div className="space-y-3">
                  <div>
                    <Label>Caller ID Prefix</Label>
                    <Input
                      value={formData.callerIdPrefix}
                      onChange={(e) => setFormData({ ...formData, callerIdPrefix: e.target.value })}
                      placeholder="[Sales]"
                    />
                    <p className="text-xs text-slate-500 mt-1">Added before caller name on inbound</p>
                  </div>
                  <div>
                    <Label>Override Caller Name</Label>
                    <Input
                      value={formData.callerIdName}
                      onChange={(e) => setFormData({ ...formData, callerIdName: e.target.value })}
                      placeholder="Leave empty to keep original"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                  Routing
                </h3>
                <div className="space-y-3">
                  {/* Time Condition Selector */}
                  <div>
                    <Label>Time Condition (Optional)</Label>
                    <select
                      value={formData.timeConditionId}
                      onChange={(e) => setFormData({ ...formData, timeConditionId: e.target.value })}
                      className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                    >
                      <option value="">No time condition</option>
                      {timeConditions.map((tc) => (
                        <option key={tc.id} value={tc.id}>
                          {tc.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-slate-500 mt-1">
                      Route based on time of day / holidays
                    </p>
                  </div>

                  <div>
                    <Label>Default Route Type</Label>
                    <select
                      value={formData.routeType}
                      onChange={(e) => setFormData({ ...formData, routeType: e.target.value, callFlowId: "" })}
                      className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                    >
                      <option value="extension">Extension</option>
                      <option value="forward">Forward to Number</option>
                      <option value="voicemail">Voicemail</option>
                      <option value="ivr">IVR Menu</option>
                      <option value="call_flow">Call Flow</option>
                    </select>
                    {formData.timeConditionId && (
                      <p className="text-xs text-purple-600 dark:text-purple-400 mt-1">
                        Time condition will override this when active
                      </p>
                    )}
                  </div>

                  {formData.routeType === "call_flow" ? (
                    <div>
                      <Label>Call Flow</Label>
                      <select
                        value={formData.callFlowId}
                        onChange={(e) => setFormData({ ...formData, callFlowId: e.target.value })}
                        className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                      >
                        <option value="">Select a call flow</option>
                        {callFlows.filter(cf => cf.enabled).map((cf) => (
                          <option key={cf.id} value={cf.id}>
                            {cf.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">
                        Route using visual call flow builder
                      </p>
                    </div>
                  ) : (
                    <div>
                      <Label>
                        {formData.routeType === "extension" ? "Extension Number" : 
                         formData.routeType === "voicemail" ? "Voicemail Extension" : 
                         formData.routeType === "ivr" ? "IVR Extension" : "Forward To"}
                      </Label>
                      <Input
                        value={formData.routeDestination}
                        onChange={(e) => setFormData({ ...formData, routeDestination: e.target.value })}
                        placeholder={formData.routeType === "forward" ? "+441234567890" : formData.routeType === "ivr" ? "9001" : "1001"}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={saving}>
                  {saving ? "Saving..." : editingNumber ? "Update" : "Add Number"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-lg mx-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Import Numbers
              </h2>
              <Button variant="ghost" size="icon" onClick={() => { setShowImportModal(false); setImportResults(null); setImportText("") }}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <Label>Numbers (CSV format: number,name)</Label>
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="+441234567890,Main Line\n+441234567891,Support\n+441234567892"
                  className="w-full h-40 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono"
                />
                <p className="text-xs text-slate-500 mt-1">One number per line. Optional name after comma.</p>
              </div>

              {importResults && (
                <div className={`p-3 rounded-lg ${importResults.errors.length > 0 ? "bg-amber-50 dark:bg-amber-900/20" : "bg-emerald-50 dark:bg-emerald-900/20"}`}>
                  <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                    ✓ Created {importResults.created} numbers
                  </p>
                  {importResults.errors.length > 0 && (
                    <div className="mt-2">
                      <p className="text-sm text-amber-700 dark:text-amber-400">
                        {importResults.errors.length} failed:
                      </p>
                      <ul className="text-xs text-amber-600 dark:text-amber-500 mt-1">
                        {importResults.errors.slice(0, 5).map((err, i) => (
                          <li key={i}>{err.number}: {err.error}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => { setShowImportModal(false); setImportResults(null); setImportText("") }}>
                  Close
                </Button>
                <Button className="flex-1" onClick={handleImport} disabled={saving || !importText.trim()}>
                  {saving ? "Importing..." : "Import"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
