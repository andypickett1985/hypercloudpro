import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const isSuperadmin = session.user.role === "superadmin"
  const userTenantId = session.user.tenantId
  
  // Get tenantId from query params (for superadmin tenant filtering)
  const { searchParams } = new URL(req.url)
  const filterTenantId = searchParams.get("tenantId")

  // Determine which tenant to filter by
  let tenantFilter: string | undefined
  if (isSuperadmin && filterTenantId) {
    tenantFilter = filterTenantId
  } else if (!isSuperadmin && userTenantId) {
    tenantFilter = userTenantId
  }

  const users = await prisma.user.findMany({
    where: tenantFilter ? { tenantId: tenantFilter } : {},
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      enabled: true,
      createdAt: true,
      tenant: {
        select: { id: true, name: true, domain: true },
      },
    },
    orderBy: { name: "asc" },
  })

  return NextResponse.json(users)
}

