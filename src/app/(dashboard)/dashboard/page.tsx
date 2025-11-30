"use client"

import { useSession } from "next-auth/react"
import { useTenant } from "@/lib/tenant-context"
import { Phone, Building2, Users, Activity } from "lucide-react"
import { useEffect, useState } from "react"

interface Stats {
  extensions: number
  users: number
  tenants?: number
}

export default function DashboardPage() {
  const { data: session } = useSession()
  const { selectedTenant, isLoading: tenantLoading } = useTenant()
  const [stats, setStats] = useState<Stats>({ extensions: 0, users: 0, tenants: 0 })
  const [loading, setLoading] = useState(true)

  const isSuperadmin = session?.user?.role === "superadmin"

  useEffect(() => {
    async function loadStats() {
      if (tenantLoading) return
      
      setLoading(true)
      try {
        const tenantParam = selectedTenant ? `?tenantId=${selectedTenant.id}` : ""
        
        const [extRes, userRes] = await Promise.all([
          fetch(`/api/extensions${tenantParam}`),
          fetch(`/api/users${tenantParam}`),
        ])

        const extensions = extRes.ok ? (await extRes.json()).length : 0
        const users = userRes.ok ? (await userRes.json()).length : 0

        let tenants = 0
        if (isSuperadmin) {
          const tenantsRes = await fetch("/api/tenants")
          tenants = tenantsRes.ok ? (await tenantsRes.json()).length : 0
        }

        setStats({ extensions, users, tenants })
      } catch (error) {
        console.error("Failed to load stats:", error)
      } finally {
        setLoading(false)
      }
    }
    loadStats()
  }, [selectedTenant, tenantLoading, isSuperadmin])

  const statCards = [
    {
      name: "Extensions",
      value: stats.extensions,
      icon: Phone,
      color: "bg-blue-500",
      href: "/dashboard/extensions",
    },
    {
      name: "Users",
      value: stats.users,
      icon: Users,
      color: "bg-violet-500",
      href: "/dashboard/users",
    },
    {
      name: "Active Calls",
      value: 0,
      icon: Activity,
      color: "bg-amber-500",
      href: "#",
    },
  ]

  if (isSuperadmin) {
    statCards.push({
      name: "Total Tenants",
      value: stats.tenants || 0,
      icon: Building2,
      color: "bg-emerald-500",
      href: "/dashboard/tenants",
    })
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Welcome back, {session?.user?.name}
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          {selectedTenant ? (
            <>Viewing data for <span className="font-medium text-blue-600 dark:text-blue-400">{selectedTenant.name}</span></>
          ) : (
            "Here's an overview of your PBX system"
          )}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((stat) => (
          <a
            key={stat.name}
            href={stat.href}
            className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  {stat.name}
                </p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">
                  {loading ? (
                    <span className="inline-block w-8 h-8 bg-slate-200 dark:bg-slate-700 animate-pulse rounded"></span>
                  ) : (
                    stat.value
                  )}
                </p>
              </div>
              <div className={`${stat.color} p-3 rounded-lg`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>
            </div>
          </a>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <a
            href="/dashboard/extensions"
            className="flex items-center gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <div className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg">
              <Phone className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="font-medium text-slate-900 dark:text-white">
                Manage Extensions
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Add, edit or remove extensions
              </p>
            </div>
          </a>

          {isSuperadmin && (
            <a
              href="/dashboard/tenants"
              className="flex items-center gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="bg-emerald-100 dark:bg-emerald-900/30 p-2 rounded-lg">
                <Building2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white">
                  Manage Tenants
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  View and manage all tenants
                </p>
              </div>
            </a>
          )}

          <a
            href="/dashboard/users"
            className="flex items-center gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <div className="bg-violet-100 dark:bg-violet-900/30 p-2 rounded-lg">
              <Users className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <p className="font-medium text-slate-900 dark:text-white">
                Manage Users
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Add or manage portal users
              </p>
            </div>
          </a>
        </div>
      </div>
    </div>
  )
}
