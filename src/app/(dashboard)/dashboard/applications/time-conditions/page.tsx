"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { useTenant } from "@/lib/tenant-context"
import { 
  Clock, Plus, Pencil, Trash2, Calendar, CheckCircle, XCircle, X, 
  Sun, Moon, AlertTriangle
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface TimeConditionPeriod {
  id?: string
  dayOfWeek: number
  startTime: string
  endTime: string
}

interface TimeConditionHoliday {
  id?: string
  name: string
  date: string
  recurring: boolean
}

interface TimeCondition {
  id: string
  name: string
  description: string | null
  matchAction: string
  matchDestination: string | null
  noMatchAction: string
  noMatchDestination: string | null
  enabled: boolean
  periods: TimeConditionPeriod[]
  holidays: TimeConditionHoliday[]
  currentlyInHours?: boolean
  _count?: { phoneNumbers: number }
}

const DAYS_OF_WEEK = [
  { value: 0, label: "Sunday", short: "Sun" },
  { value: 1, label: "Monday", short: "Mon" },
  { value: 2, label: "Tuesday", short: "Tue" },
  { value: 3, label: "Wednesday", short: "Wed" },
  { value: 4, label: "Thursday", short: "Thu" },
  { value: 5, label: "Friday", short: "Fri" },
  { value: 6, label: "Saturday", short: "Sat" },
]

const ACTION_OPTIONS = [
  { value: "continue", label: "Continue to Destination" },
  { value: "extension", label: "Route to Extension" },
  { value: "forward", label: "Forward to Number" },
  { value: "voicemail", label: "Send to Voicemail" },
]

// Default UK bank holidays
const UK_BANK_HOLIDAYS_2025 = [
  { name: "New Year's Day", date: "2025-01-01", recurring: true },
  { name: "Good Friday", date: "2025-04-18", recurring: false },
  { name: "Easter Monday", date: "2025-04-21", recurring: false },
  { name: "Early May Bank Holiday", date: "2025-05-05", recurring: false },
  { name: "Spring Bank Holiday", date: "2025-05-26", recurring: false },
  { name: "Summer Bank Holiday", date: "2025-08-25", recurring: false },
  { name: "Christmas Day", date: "2025-12-25", recurring: true },
  { name: "Boxing Day", date: "2025-12-26", recurring: true },
]

const UK_BANK_HOLIDAYS_2026 = [
  { name: "New Year's Day", date: "2026-01-01", recurring: true },
  { name: "Good Friday", date: "2026-04-03", recurring: false },
  { name: "Easter Monday", date: "2026-04-06", recurring: false },
  { name: "Early May Bank Holiday", date: "2026-05-04", recurring: false },
  { name: "Spring Bank Holiday", date: "2026-05-25", recurring: false },
  { name: "Summer Bank Holiday", date: "2026-08-31", recurring: false },
  { name: "Christmas Day", date: "2026-12-25", recurring: true },
  { name: "Boxing Day", date: "2026-12-26", recurring: true },
]

// Default business hours (Mon-Fri 9:00-17:30)
const DEFAULT_PERIODS: TimeConditionPeriod[] = [
  { dayOfWeek: 1, startTime: "09:00", endTime: "17:30" },
  { dayOfWeek: 2, startTime: "09:00", endTime: "17:30" },
  { dayOfWeek: 3, startTime: "09:00", endTime: "17:30" },
  { dayOfWeek: 4, startTime: "09:00", endTime: "17:30" },
  { dayOfWeek: 5, startTime: "09:00", endTime: "17:30" },
]

export default function TimeConditionsPage() {
  const { data: session } = useSession()
  const { selectedTenant } = useTenant()
  
  const [timeConditions, setTimeConditions] = useState<TimeCondition[]>([])
  const [loading, setLoading] = useState(true)
  
  // Modal state
  const [showModal, setShowModal] = useState(false)
  const [editingCondition, setEditingCondition] = useState<TimeCondition | null>(null)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<"schedule" | "holidays" | "actions">("schedule")

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    matchAction: "continue",
    matchDestination: "",
    noMatchAction: "continue",
    noMatchDestination: "",
  })
  const [periods, setPeriods] = useState<TimeConditionPeriod[]>([])
  const [holidays, setHolidays] = useState<TimeConditionHoliday[]>([])

  const isSuperadmin = session?.user?.role === "superadmin"
  const userTenantId = session?.user?.tenantId

  const loadTimeConditions = useCallback(async () => {
    setLoading(true)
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
    } finally {
      setLoading(false)
    }
  }, [isSuperadmin, selectedTenant, userTenantId])

  useEffect(() => {
    loadTimeConditions()
  }, [loadTimeConditions])

  function openCreateModal() {
    setEditingCondition(null)
    setFormData({
      name: "",
      description: "",
      matchAction: "continue",
      matchDestination: "",
      noMatchAction: "continue",
      noMatchDestination: "",
    })
    setPeriods([...DEFAULT_PERIODS])
    setHolidays([])
    setActiveTab("schedule")
    setShowModal(true)
  }

  function openEditModal(tc: TimeCondition) {
    setEditingCondition(tc)
    setFormData({
      name: tc.name,
      description: tc.description || "",
      matchAction: tc.matchAction,
      matchDestination: tc.matchDestination || "",
      noMatchAction: tc.noMatchAction,
      noMatchDestination: tc.noMatchDestination || "",
    })
    setPeriods(tc.periods.map(p => ({ ...p })))
    setHolidays(tc.holidays.map(h => ({ 
      ...h, 
      date: h.date.split("T")[0] 
    })))
    setActiveTab("schedule")
    setShowModal(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)

    try {
      const url = editingCondition
        ? `/api/time-conditions/${editingCondition.id}`
        : "/api/time-conditions"
      
      const method = editingCondition ? "PATCH" : "POST"
      
      const body: Record<string, unknown> = {
        name: formData.name,
        description: formData.description || null,
        matchAction: formData.matchAction,
        matchDestination: formData.matchDestination || null,
        noMatchAction: formData.noMatchAction,
        noMatchDestination: formData.noMatchDestination || null,
        periods: periods.map(p => ({
          dayOfWeek: p.dayOfWeek,
          startTime: p.startTime,
          endTime: p.endTime,
        })),
        holidays: holidays.map(h => ({
          name: h.name,
          date: h.date,
          recurring: h.recurring,
        })),
      }

      if (!editingCondition) {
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
        loadTimeConditions()
      } else {
        const data = await res.json()
        alert(data.error || "Failed to save")
      }
    } catch (error) {
      alert("Failed to save time condition")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this time condition?")) return

    try {
      const res = await fetch(`/api/time-conditions/${id}`, { method: "DELETE" })
      if (res.ok) {
        loadTimeConditions()
      } else {
        alert("Failed to delete")
      }
    } catch (error) {
      alert("Failed to delete")
    }
  }

  async function handleToggleEnabled(tc: TimeCondition) {
    try {
      const res = await fetch(`/api/time-conditions/${tc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !tc.enabled }),
      })
      if (res.ok) {
        loadTimeConditions()
      }
    } catch (error) {
      console.error("Failed to toggle:", error)
    }
  }

  // Period management
  function addPeriod(dayOfWeek: number) {
    setPeriods([...periods, { dayOfWeek, startTime: "09:00", endTime: "17:30" }])
  }

  function removePeriod(index: number) {
    setPeriods(periods.filter((_, i) => i !== index))
  }

  function updatePeriod(index: number, field: "startTime" | "endTime", value: string) {
    const updated = [...periods]
    updated[index] = { ...updated[index], [field]: value }
    setPeriods(updated)
  }

  // Holiday management
  function addHoliday() {
    setHolidays([...holidays, { name: "", date: "", recurring: false }])
  }

  function removeHoliday(index: number) {
    setHolidays(holidays.filter((_, i) => i !== index))
  }

  function updateHoliday(index: number, field: keyof TimeConditionHoliday, value: string | boolean) {
    const updated = [...holidays]
    updated[index] = { ...updated[index], [field]: value }
    setHolidays(updated)
  }

  function addUKBankHolidays(year: "2025" | "2026") {
    const bankHolidays = year === "2025" ? UK_BANK_HOLIDAYS_2025 : UK_BANK_HOLIDAYS_2026
    const existingDates = new Set(holidays.map(h => h.date))
    const newHolidays = bankHolidays.filter(h => !existingDates.has(h.date))
    setHolidays([...holidays, ...newHolidays])
  }

  // Get periods grouped by day
  function getPeriodsByDay(dayOfWeek: number) {
    return periods
      .map((p, index) => ({ ...p, index }))
      .filter(p => p.dayOfWeek === dayOfWeek)
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
            <Clock className="h-7 w-7 text-teal-600" />
            Time Conditions
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Manage time-based call routing schedules
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4 mr-2" />
          Add Time Condition
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-teal-100 dark:bg-teal-900/30">
              <Clock className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Total Conditions</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{timeConditions.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
              <Sun className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">In Hours</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {timeConditions.filter(tc => tc.currentlyInHours && tc.enabled).length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
              <Moon className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Out of Hours</p>
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {timeConditions.filter(tc => !tc.currentlyInHours && tc.enabled).length}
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
                  Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Current Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Schedule
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Holidays
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Used By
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
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <div className="animate-spin h-8 w-8 border-4 border-teal-600 border-t-transparent rounded-full mx-auto"></div>
                    <p className="text-slate-500 mt-4">Loading time conditions...</p>
                  </td>
                </tr>
              ) : timeConditions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <Clock className="h-12 w-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                    <p className="text-slate-500 dark:text-slate-400">No time conditions found</p>
                    <Button variant="outline" className="mt-4" onClick={openCreateModal}>
                      <Plus className="h-4 w-4 mr-2" />
                      Create First Time Condition
                    </Button>
                  </td>
                </tr>
              ) : (
                timeConditions.map((tc) => (
                  <tr key={tc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3">
                      <div>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {tc.name}
                        </span>
                        {tc.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {tc.description}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {tc.enabled ? (
                        tc.currentlyInHours ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                            <Sun className="h-3 w-3" />
                            In Hours
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                            <Moon className="h-3 w-3" />
                            Out of Hours
                          </span>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-500">
                          <AlertTriangle className="h-3 w-3" />
                          Disabled
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-0.5">
                        {DAYS_OF_WEEK.map(day => {
                          const hasSchedule = tc.periods.some(p => p.dayOfWeek === day.value)
                          return (
                            <span
                              key={day.value}
                              className={`w-6 h-6 text-xs flex items-center justify-center rounded ${
                                hasSchedule
                                  ? "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400"
                                  : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600"
                              }`}
                              title={day.label}
                            >
                              {day.short[0]}
                            </span>
                          )
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {tc.holidays.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                          <Calendar className="h-3 w-3" />
                          {tc.holidays.length} holidays
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">None</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        {tc._count?.phoneNumbers || 0} numbers
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleToggleEnabled(tc)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                          tc.enabled
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-500"
                        }`}
                      >
                        {tc.enabled ? (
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
                          onClick={() => openEditModal(tc)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                          onClick={() => handleDelete(tc.id)}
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
          <div className="bg-white dark:bg-slate-900 rounded-xl w-full max-w-3xl mx-4 max-h-[90vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {editingCondition ? "Edit Time Condition" : "New Time Condition"}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setActiveTab("schedule")}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === "schedule"
                    ? "text-teal-600 border-b-2 border-teal-600"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                <Clock className="h-4 w-4 inline-block mr-2" />
                Schedule
              </button>
              <button
                onClick={() => setActiveTab("holidays")}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === "holidays"
                    ? "text-teal-600 border-b-2 border-teal-600"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                <Calendar className="h-4 w-4 inline-block mr-2" />
                Holidays ({holidays.length})
              </button>
              <button
                onClick={() => setActiveTab("actions")}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === "actions"
                    ? "text-teal-600 border-b-2 border-teal-600"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                <Sun className="h-4 w-4 inline-block mr-2" />
                Actions
              </button>
            </div>

            {/* Modal Content */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
              <div className="p-6 space-y-6">
                {/* Basic Info (always visible) */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Name *</Label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Business Hours"
                      required
                    />
                  </div>
                  <div>
                    <Label>Description</Label>
                    <Input
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Standard office hours"
                    />
                  </div>
                </div>

                {/* Schedule Tab */}
                {activeTab === "schedule" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Weekly Schedule (UK Timezone)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Configure when calls should route to &quot;In Hours&quot; destination
                      </p>
                    </div>

                    {DAYS_OF_WEEK.map(day => {
                      const dayPeriods = getPeriodsByDay(day.value)
                      return (
                        <div key={day.value} className="flex items-start gap-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                          <div className="w-24 pt-1">
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                              {day.label}
                            </span>
                          </div>
                          <div className="flex-1 space-y-2">
                            {dayPeriods.length === 0 ? (
                              <p className="text-sm text-slate-400 italic">Closed</p>
                            ) : (
                              dayPeriods.map(period => (
                                <div key={period.index} className="flex items-center gap-2">
                                  <Input
                                    type="time"
                                    value={period.startTime}
                                    onChange={(e) => updatePeriod(period.index, "startTime", e.target.value)}
                                    className="w-32"
                                  />
                                  <span className="text-slate-500">to</span>
                                  <Input
                                    type="time"
                                    value={period.endTime}
                                    onChange={(e) => updatePeriod(period.index, "endTime", e.target.value)}
                                    className="w-32"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-red-500"
                                    onClick={() => removePeriod(period.index)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              ))
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => addPeriod(day.value)}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Holidays Tab */}
                {activeTab === "holidays" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Holidays (Treated as Out of Hours)
                      </h3>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => addUKBankHolidays("2025")}
                        >
                          Add UK 2025
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => addUKBankHolidays("2026")}
                        >
                          Add UK 2026
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={addHoliday}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Custom
                        </Button>
                      </div>
                    </div>

                    {holidays.length === 0 ? (
                      <div className="text-center py-8 text-slate-500">
                        <Calendar className="h-10 w-10 mx-auto mb-2 opacity-50" />
                        <p>No holidays configured</p>
                        <p className="text-xs mt-1">Add UK bank holidays or custom dates</p>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[400px] overflow-y-auto">
                        {holidays.map((holiday, index) => (
                          <div key={index} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                            <Input
                              value={holiday.name}
                              onChange={(e) => updateHoliday(index, "name", e.target.value)}
                              placeholder="Holiday name"
                              className="flex-1"
                            />
                            <Input
                              type="date"
                              value={holiday.date}
                              onChange={(e) => updateHoliday(index, "date", e.target.value)}
                              className="w-40"
                            />
                            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              <input
                                type="checkbox"
                                checked={holiday.recurring}
                                onChange={(e) => updateHoliday(index, "recurring", e.target.checked)}
                                className="rounded border-slate-300"
                              />
                              Yearly
                            </label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-red-500"
                              onClick={() => removeHoliday(index)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Actions Tab */}
                {activeTab === "actions" && (
                  <div className="space-y-6">
                    {/* In Hours Action */}
                    <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg border border-emerald-200 dark:border-emerald-800">
                      <div className="flex items-center gap-2 mb-3">
                        <Sun className="h-5 w-5 text-emerald-600" />
                        <h3 className="font-medium text-emerald-700 dark:text-emerald-400">
                          When In Hours (Match)
                        </h3>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>Action</Label>
                          <select
                            value={formData.matchAction}
                            onChange={(e) => setFormData({ ...formData, matchAction: e.target.value })}
                            className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                          >
                            {ACTION_OPTIONS.map(opt => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </div>
                        {formData.matchAction !== "continue" && (
                          <div>
                            <Label>
                              {formData.matchAction === "extension" ? "Extension" : 
                               formData.matchAction === "forward" ? "Forward To" : 
                               "Voicemail Extension"}
                            </Label>
                            <Input
                              value={formData.matchDestination}
                              onChange={(e) => setFormData({ ...formData, matchDestination: e.target.value })}
                              placeholder={formData.matchAction === "forward" ? "+441234567890" : "1001"}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Out of Hours Action */}
                    <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg border border-indigo-200 dark:border-indigo-800">
                      <div className="flex items-center gap-2 mb-3">
                        <Moon className="h-5 w-5 text-indigo-600" />
                        <h3 className="font-medium text-indigo-700 dark:text-indigo-400">
                          When Out of Hours (No Match / Holiday)
                        </h3>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>Action</Label>
                          <select
                            value={formData.noMatchAction}
                            onChange={(e) => setFormData({ ...formData, noMatchAction: e.target.value })}
                            className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                          >
                            {ACTION_OPTIONS.map(opt => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </div>
                        {formData.noMatchAction !== "continue" && (
                          <div>
                            <Label>
                              {formData.noMatchAction === "extension" ? "Extension" : 
                               formData.noMatchAction === "forward" ? "Forward To" : 
                               "Voicemail Extension"}
                            </Label>
                            <Input
                              value={formData.noMatchDestination}
                              onChange={(e) => setFormData({ ...formData, noMatchDestination: e.target.value })}
                              placeholder={formData.noMatchAction === "forward" ? "+441234567890" : "1001"}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex gap-2 p-6 border-t border-slate-200 dark:border-slate-700">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={saving}>
                  {saving ? "Saving..." : editingCondition ? "Update" : "Create"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}


