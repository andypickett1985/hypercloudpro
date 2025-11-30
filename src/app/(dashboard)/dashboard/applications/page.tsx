"use client"

import { useSession } from "next-auth/react"
import { Hash, Layers, PhoneForwarded, Users2, Mic } from "lucide-react"
import Link from "next/link"

const applications = [
  {
    name: "Number Manager",
    description: "Manage inbound phone numbers, routing, and caller ID settings",
    href: "/dashboard/applications/numbers",
    icon: Hash,
    color: "teal",
    available: true,
  },
  {
    name: "Ring Groups",
    description: "Create groups of extensions that ring together",
    href: "/dashboard/applications/ring-groups",
    icon: Users2,
    color: "blue",
    available: false,
  },
  {
    name: "IVR / Auto Attendant",
    description: "Build interactive voice menus for callers",
    href: "/dashboard/applications/ivr",
    icon: Mic,
    color: "violet",
    available: false,
  },
  {
    name: "Call Forwarding",
    description: "Configure call forwarding rules and schedules",
    href: "/dashboard/applications/forwarding",
    icon: PhoneForwarded,
    color: "amber",
    available: false,
  },
]

export default function ApplicationsPage() {
  const { data: session } = useSession()

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
          <Layers className="h-7 w-7 text-indigo-600" />
          Applications
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          Configure PBX applications and call routing
        </p>
      </div>

      {/* Applications Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {applications.map((app) => {
          const colorClasses = {
            teal: "from-teal-50 to-cyan-50 dark:from-teal-900/20 dark:to-cyan-900/20 border-teal-200 dark:border-teal-800",
            blue: "from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800",
            violet: "from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20 border-violet-200 dark:border-violet-800",
            amber: "from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-amber-200 dark:border-amber-800",
          }

          const iconClasses = {
            teal: "text-teal-600 dark:text-teal-400",
            blue: "text-blue-600 dark:text-blue-400",
            violet: "text-violet-600 dark:text-violet-400",
            amber: "text-amber-600 dark:text-amber-400",
          }

          const textClasses = {
            teal: "text-teal-900 dark:text-teal-100",
            blue: "text-blue-900 dark:text-blue-100",
            violet: "text-violet-900 dark:text-violet-100",
            amber: "text-amber-900 dark:text-amber-100",
          }

          const descClasses = {
            teal: "text-teal-600 dark:text-teal-400",
            blue: "text-blue-600 dark:text-blue-400",
            violet: "text-violet-600 dark:text-violet-400",
            amber: "text-amber-600 dark:text-amber-400",
          }

          if (!app.available) {
            return (
              <div
                key={app.name}
                className={`relative p-6 bg-gradient-to-br ${colorClasses[app.color as keyof typeof colorClasses]} rounded-xl border opacity-60 cursor-not-allowed`}
              >
                <div className="absolute top-3 right-3">
                  <span className="text-xs bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-full">
                    Coming Soon
                  </span>
                </div>
                <app.icon className={`h-10 w-10 ${iconClasses[app.color as keyof typeof iconClasses]} mb-4`} />
                <h3 className={`font-semibold ${textClasses[app.color as keyof typeof textClasses]} text-lg`}>
                  {app.name}
                </h3>
                <p className={`text-sm ${descClasses[app.color as keyof typeof descClasses]} mt-2`}>
                  {app.description}
                </p>
              </div>
            )
          }

          return (
            <Link
              key={app.name}
              href={app.href}
              className={`p-6 bg-gradient-to-br ${colorClasses[app.color as keyof typeof colorClasses]} rounded-xl border hover:shadow-lg transition-all duration-200 hover:-translate-y-1`}
            >
              <app.icon className={`h-10 w-10 ${iconClasses[app.color as keyof typeof iconClasses]} mb-4`} />
              <h3 className={`font-semibold ${textClasses[app.color as keyof typeof textClasses]} text-lg`}>
                {app.name}
              </h3>
              <p className={`text-sm ${descClasses[app.color as keyof typeof descClasses]} mt-2`}>
                {app.description}
              </p>
            </Link>
          )
        })}
      </div>
    </div>
  )
}


