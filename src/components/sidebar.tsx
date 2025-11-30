"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { signOut, useSession } from "next-auth/react"
import {
  LayoutDashboard,
  Phone,
  PhoneCall,
  Users,
  Settings,
  LogOut,
  Moon,
  Sun,
  ChevronDown,
  Building2,
  Globe,
  Shield,
  FileText,
  Volume2,
  Layers,
  Hash,
  Clock,
  Server,
  Mic,
  Menu,
  Monitor,
  Eye,
  Activity,
  GitBranch,
  BookUser,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useState, useEffect } from "react"
import { TenantSelector } from "./tenant-selector"

const tenantNavigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Extensions", href: "/dashboard/extensions", icon: Phone },
  { name: "Contacts", href: "/dashboard/contacts", icon: BookUser },
  { name: "Call Records", href: "/dashboard/call-records", icon: PhoneCall },
  { name: "Call Recordings", href: "/dashboard/recordings", icon: Mic },
  { name: "Users", href: "/dashboard/users", icon: Users },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
]

const applicationsNavigation = [
  { name: "Number Manager", href: "/dashboard/applications/numbers", icon: Hash },
  { name: "Flow Builder", href: "/dashboard/flow-builder", icon: GitBranch },
  { name: "Time Conditions", href: "/dashboard/applications/time-conditions", icon: Clock },
  { name: "IVR Menus", href: "/dashboard/applications/ivr", icon: Menu },
  { name: "Call Groups", href: "/dashboard/applications/call-groups", icon: Users },
]

const liveReportingNavigation = [
  { name: "Wallboard", href: "/dashboard/live-reporting/wallboard", icon: Monitor },
  { name: "Supervisor", href: "/dashboard/live-reporting/supervisor", icon: Eye },
]

const globalNavigation = [
  { name: "All Tenants", href: "/dashboard/tenants", icon: Building2 },
  { name: "Providers", href: "/dashboard/global/providers", icon: Server },
  { name: "System Sounds", href: "/dashboard/global/sounds", icon: Volume2 },
  { name: "Global Settings", href: "/dashboard/global", icon: Globe },
  { name: "Logs", href: "/dashboard/logs", icon: FileText },
]

export function Sidebar() {
  const pathname = usePathname()
  const { theme, setTheme } = useTheme()
  const { data: session } = useSession()
  const [mounted, setMounted] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isSuperadmin = session?.user?.role === "superadmin"

  return (
    <div className="flex h-screen w-64 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Logo */}
      <div className="flex h-16 items-center justify-center border-b border-slate-200 dark:border-slate-800 px-4">
        {mounted && (
          <Image
            src={theme === "dark" ? "/images/logo-light.jpg" : "/images/logo-dark.jpg"}
            alt="Logo"
            width={150}
            height={40}
            className="h-8 w-auto"
          />
        )}
      </div>

      {/* Tenant Selector for Superadmin */}
      {isSuperadmin && (
        <div className="px-3 py-3 border-b border-slate-200 dark:border-slate-800">
          <TenantSelector />
        </div>
      )}

      {/* Tenant Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        <div className="mb-2">
          <span className="px-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Tenant
          </span>
        </div>
        {tenantNavigation.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.name}
            </Link>
          )
        })}

        {/* Applications Section */}
        <div className="mt-6 mb-2">
          <span className="px-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-2">
            <Layers className="h-3 w-3" />
            Applications
          </span>
        </div>
        {applicationsNavigation.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-teal-50 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.name}
            </Link>
          )
        })}

        {/* Live Reporting Section */}
        <div className="mt-6 mb-2">
          <span className="px-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-2">
            <Activity className="h-3 w-3" />
            Live Reporting
          </span>
        </div>
        {liveReportingNavigation.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-purple-50 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.name}
            </Link>
          )
        })}

        {/* Global Section for Superadmin */}
        {isSuperadmin && (
          <>
            <div className="mt-6 mb-2">
              <span className="px-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <Shield className="h-3 w-3" />
                Global
              </span>
            </div>
            {globalNavigation.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-violet-50 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                </Link>
              )
            })}
          </>
        )}
      </nav>

      {/* Theme toggle */}
      <div className="border-t border-slate-200 dark:border-slate-800 px-3 py-3">
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
        >
          {mounted && (
            <>
              {theme === "dark" ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
              {theme === "dark" ? "Light Mode" : "Dark Mode"}
            </>
          )}
        </button>
      </div>

      {/* User menu */}
      <div className="border-t border-slate-200 dark:border-slate-800 p-3">
        <div className="relative">
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white text-sm font-medium">
              {session?.user?.name?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {session?.user?.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {session?.user?.role}
              </p>
            </div>
            <ChevronDown className={cn(
              "h-4 w-4 text-slate-400 transition-transform",
              userMenuOpen && "rotate-180"
            )} />
          </button>

          {userMenuOpen && (
            <div className="absolute bottom-full left-0 right-0 mb-1 rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 shadow-lg">
              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
