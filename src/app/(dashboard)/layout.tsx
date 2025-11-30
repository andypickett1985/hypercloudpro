import { Sidebar } from "@/components/sidebar"
import { TenantProvider } from "@/lib/tenant-context"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  const isSuperadmin = session?.user?.role === "superadmin"
  
  // Load initial tenants for the provider
  const tenants = isSuperadmin 
    ? await prisma.tenant.findMany({
        where: { enabled: true },
        select: { id: true, name: true, domain: true },
        orderBy: { name: "asc" },
      })
    : session?.user?.tenantId 
      ? await prisma.tenant.findMany({
          where: { id: session.user.tenantId },
          select: { id: true, name: true, domain: true },
        })
      : []

  return (
    <TenantProvider 
      initialTenants={tenants}
      userTenantId={session?.user?.tenantId}
      isSuperadmin={isSuperadmin}
    >
      <div className="flex h-screen overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950">
          {children}
        </main>
      </div>
    </TenantProvider>
  )
}
