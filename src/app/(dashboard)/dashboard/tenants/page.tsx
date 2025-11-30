import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { redirect } from "next/navigation"
import { Building2, Plus, Users, Phone } from "lucide-react"
import { TenantsList } from "./tenants-list"

export default async function TenantsPage() {
  const session = await auth()

  if (session?.user?.role !== "superadmin") {
    redirect("/dashboard")
  }

  const tenants = await prisma.tenant.findMany({
    include: {
      _count: {
        select: { users: true, extensions: true },
      },
      outboundProvider: {
        select: { id: true, name: true },
      },
      failoverProvider: {
        select: { id: true, name: true },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
            <Building2 className="h-7 w-7 text-blue-600" />
            Tenants
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Manage all tenants in your PBX system
          </p>
        </div>
      </div>

      <TenantsList initialTenants={tenants} />
    </div>
  )
}

