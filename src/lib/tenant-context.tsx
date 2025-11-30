"use client"

import { createContext, useContext, useState, useEffect, ReactNode } from "react"

interface Tenant {
  id: string
  name: string
  domain: string
}

interface TenantContextType {
  tenants: Tenant[]
  selectedTenant: Tenant | null
  setSelectedTenant: (tenant: Tenant | null) => void
  isLoading: boolean
}

const TenantContext = createContext<TenantContextType | undefined>(undefined)

export function TenantProvider({ 
  children, 
  initialTenants = [],
  userTenantId = null,
  isSuperadmin = false
}: { 
  children: ReactNode
  initialTenants?: Tenant[]
  userTenantId?: string | null
  isSuperadmin?: boolean
}) {
  const [tenants, setTenants] = useState<Tenant[]>(initialTenants)
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function loadTenants() {
      if (isSuperadmin) {
        try {
          const res = await fetch("/api/tenants")
          if (res.ok) {
            const data = await res.json()
            setTenants(data)
            // Auto-select first tenant or restore from localStorage
            const savedTenantId = localStorage.getItem("selectedTenantId")
            const savedTenant = data.find((t: Tenant) => t.id === savedTenantId)
            if (savedTenant) {
              setSelectedTenant(savedTenant)
            } else if (data.length > 0) {
              setSelectedTenant(data[0])
            }
          }
        } catch (error) {
          console.error("Failed to load tenants:", error)
        }
      } else if (userTenantId && initialTenants.length > 0) {
        const userTenant = initialTenants.find(t => t.id === userTenantId)
        if (userTenant) {
          setSelectedTenant(userTenant)
        }
      }
      setIsLoading(false)
    }
    loadTenants()
  }, [isSuperadmin, userTenantId, initialTenants])

  const handleSetSelectedTenant = (tenant: Tenant | null) => {
    setSelectedTenant(tenant)
    if (tenant) {
      localStorage.setItem("selectedTenantId", tenant.id)
    } else {
      localStorage.removeItem("selectedTenantId")
    }
  }

  return (
    <TenantContext.Provider value={{ 
      tenants, 
      selectedTenant, 
      setSelectedTenant: handleSetSelectedTenant,
      isLoading 
    }}>
      {children}
    </TenantContext.Provider>
  )
}

export function useTenant() {
  const context = useContext(TenantContext)
  if (context === undefined) {
    throw new Error("useTenant must be used within a TenantProvider")
  }
  return context
}

