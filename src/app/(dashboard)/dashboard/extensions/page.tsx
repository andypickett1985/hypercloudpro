"use client"

import { useSession } from "next-auth/react"
import { useTenant } from "@/lib/tenant-context"
import { Phone } from "lucide-react"
import { useEffect, useState } from "react"
import { ExtensionsList } from "./extensions-list"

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

export default function ExtensionsPage() {
  const { data: session } = useSession()
  const { selectedTenant, tenants, isLoading: tenantLoading } = useTenant()
  const [extensions, setExtensions] = useState<Extension[]>([])
  const [loading, setLoading] = useState(true)

  const isSuperadmin = session?.user?.role === "superadmin"

  useEffect(() => {
    async function loadExtensions() {
      if (tenantLoading) return
      if (!selectedTenant && !isSuperadmin) return

      setLoading(true)
      try {
        const tenantParam = selectedTenant ? `?tenantId=${selectedTenant.id}` : ""
        const res = await fetch(`/api/extensions${tenantParam}`)
        if (res.ok) {
          const data = await res.json()
          setExtensions(data)
        }
      } catch (error) {
        console.error("Failed to load extensions:", error)
      } finally {
        setLoading(false)
      }
    }
    loadExtensions()
  }, [selectedTenant, tenantLoading, isSuperadmin])

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
            <Phone className="h-7 w-7 text-blue-600" />
            Extensions
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            {selectedTenant ? (
              <>Managing extensions for <span className="font-medium text-blue-600 dark:text-blue-400">{selectedTenant.name}</span></>
            ) : (
              "Manage SIP extensions for your phone system"
            )}
          </p>
        </div>
      </div>

      {loading || tenantLoading ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto"></div>
          <p className="text-slate-600 dark:text-slate-400 mt-4">Loading extensions...</p>
        </div>
      ) : !selectedTenant && isSuperadmin ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <Phone className="h-16 w-16 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
            Select a Tenant
          </h2>
          <p className="text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Please select a tenant from the dropdown above to manage their extensions.
          </p>
        </div>
      ) : (
        <ExtensionsList
          initialExtensions={extensions}
          tenants={selectedTenant ? [selectedTenant] : tenants as Tenant[]}
          isSuperadmin={isSuperadmin}
          userTenantId={selectedTenant?.id || session?.user?.tenantId}
          selectedTenantId={selectedTenant?.id}
        />
      )}
    </div>
  )
}
