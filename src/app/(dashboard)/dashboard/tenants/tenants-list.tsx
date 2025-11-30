"use client"

import { useState, useEffect } from "react"
import { Building2, Plus, Users, Phone, MoreVertical, Pencil, Trash2, Check, X, ArrowRightLeft, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface SipProvider {
  id: string
  name: string
  description: string | null
  enabled: boolean
}

interface Tenant {
  id: string
  name: string
  domain: string
  enabled: boolean
  createdAt: Date | string
  outboundProvider?: { id: string; name: string } | null
  failoverProvider?: { id: string; name: string } | null
  _count: {
    users: number
    extensions: number
  }
}

export function TenantsList({ initialTenants }: { initialTenants: Tenant[] }) {
  const [tenants, setTenants] = useState(initialTenants)
  const [providers, setProviders] = useState<SipProvider[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({ 
    name: "", 
    domain: "", 
    outboundProviderId: "",
    failoverProviderId: ""
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Load providers on mount
  useEffect(() => {
    async function loadProviders() {
      try {
        const res = await fetch("/api/providers")
        if (res.ok) {
          const data = await res.json()
          setProviders(data.filter((p: SipProvider) => p.enabled))
        }
      } catch (error) {
        console.error("Failed to load providers:", error)
      }
    }
    loadProviders()
  }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const res = await fetch("/api/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          domain: formData.domain,
          outboundProviderId: formData.outboundProviderId || null,
          failoverProviderId: formData.failoverProviderId || null,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to create tenant")
      }

      const tenant = await res.json()
      setTenants([{ ...tenant, _count: { users: 0, extensions: 0 } }, ...tenants])
      setShowForm(false)
      setFormData({ name: "", domain: "", outboundProviderId: "", failoverProviderId: "" })
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this tenant? This will also delete all associated users and extensions.")) {
      return
    }

    try {
      const res = await fetch(`/api/tenants/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete tenant")
      setTenants(tenants.filter((t) => t.id !== id))
    } catch (err) {
      alert("Failed to delete tenant")
    }
  }

  async function handleToggle(id: string, enabled: boolean) {
    try {
      const res = await fetch(`/api/tenants/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !enabled }),
      })
      if (!res.ok) throw new Error("Failed to update tenant")
      setTenants(tenants.map((t) => (t.id === id ? { ...t, enabled: !enabled } : t)))
    } catch (err) {
      alert("Failed to update tenant")
    }
  }

  return (
    <div className="space-y-6">
      {/* Add button */}
      <div className="flex justify-end">
        <Button onClick={() => setShowForm(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Tenant
        </Button>
      </div>

      {/* Create form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-lg mx-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
              Create New Tenant
            </h2>
            <form onSubmit={handleCreate} className="space-y-4">
              {error && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Company Name"
                  required
                />
              </div>
              <div>
                <Label htmlFor="domain">Domain</Label>
                <Input
                  id="domain"
                  value={formData.domain}
                  onChange={(e) => setFormData({ ...formData, domain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })}
                  placeholder="company-name"
                  required
                />
                <p className="text-xs text-slate-500 mt-1">
                  Lowercase letters, numbers, and hyphens only
                </p>
              </div>
              
              {/* Outbound Routing Section */}
              <div className="border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
                <h3 className="text-sm font-medium text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                  <ArrowRightLeft className="h-4 w-4 text-blue-600" />
                  Outbound Routing
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="outboundProvider">Default Provider</Label>
                    <div className="relative mt-1">
                      <select
                        id="outboundProvider"
                        value={formData.outboundProviderId}
                        onChange={(e) => setFormData({ ...formData, outboundProviderId: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none pr-10"
                      >
                        <option value="">None</option>
                        {providers.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="failoverProvider">Failover Provider</Label>
                    <div className="relative mt-1">
                      <select
                        id="failoverProvider"
                        value={formData.failoverProviderId}
                        onChange={(e) => setFormData({ ...formData, failoverProviderId: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none pr-10"
                      >
                        <option value="">None</option>
                        {providers.filter(p => p.id !== formData.outboundProviderId).map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Can be configured later in Tenant Settings
                </p>
              </div>
              
              <div className="flex justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false)
                    setFormData({ name: "", domain: "", outboundProviderId: "", failoverProviderId: "" })
                    setError(null)
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? "Creating..." : "Create Tenant"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tenants list */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800/50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Tenant
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Domain
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Users
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Extensions
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Outbound
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {tenants.map((tenant) => (
              <tr key={tenant.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center gap-3">
                    <div className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg">
                      <Building2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="font-medium text-slate-900 dark:text-white">
                      {tenant.name}
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <code className="text-sm text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                    {tenant.domain}
                  </code>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                    <Users className="h-4 w-4" />
                    {tenant._count.users}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                    <Phone className="h-4 w-4" />
                    {tenant._count.extensions}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {tenant.outboundProvider ? (
                    <div className="text-sm">
                      <p className="text-slate-900 dark:text-white">{tenant.outboundProvider.name}</p>
                      {tenant.failoverProvider && (
                        <p className="text-xs text-slate-500 flex items-center gap-1">
                          <ArrowRightLeft className="h-3 w-3" />
                          {tenant.failoverProvider.name}
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="text-sm text-slate-400">Not set</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <button
                    onClick={() => handleToggle(tenant.id, tenant.enabled)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                      tenant.enabled
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    {tenant.enabled ? (
                      <>
                        <Check className="h-3 w-3" /> Active
                      </>
                    ) : (
                      <>
                        <X className="h-3 w-3" /> Disabled
                      </>
                    )}
                  </button>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                    onClick={() => handleDelete(tenant.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {tenants.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400">
                  No tenants found. Create one to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

