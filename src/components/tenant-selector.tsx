"use client"

import { useState, useRef, useEffect } from "react"
import { Building2, ChevronDown, Check } from "lucide-react"
import { useTenant } from "@/lib/tenant-context"
import { cn } from "@/lib/utils"

export function TenantSelector() {
  const { tenants, selectedTenant, setSelectedTenant, isLoading } = useTenant()
  const [open, setOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  if (isLoading) {
    return (
      <div className="h-10 w-48 bg-slate-200 dark:bg-slate-700 animate-pulse rounded-lg"></div>
    )
  }

  if (tenants.length === 0) {
    return null
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors min-w-[200px]"
      >
        <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        <span className="flex-1 text-left text-sm font-medium text-slate-900 dark:text-white truncate">
          {selectedTenant?.name || "Select Tenant"}
        </span>
        <ChevronDown className={cn(
          "h-4 w-4 text-slate-400 transition-transform",
          open && "rotate-180"
        )} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg z-50 max-h-80 overflow-y-auto">
          <div className="p-2">
            <div className="px-2 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">
              Select Tenant
            </div>
            {tenants.map((tenant) => (
              <button
                key={tenant.id}
                onClick={() => {
                  setSelectedTenant(tenant)
                  setOpen(false)
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-2 py-2 rounded-md text-left transition-colors",
                  selectedTenant?.id === tenant.id
                    ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                    : "hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                )}
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{tenant.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {tenant.domain}
                  </div>
                </div>
                {selectedTenant?.id === tenant.id && (
                  <Check className="h-4 w-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

