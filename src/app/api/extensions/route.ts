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

  const extensions = await prisma.extension.findMany({
    where: tenantFilter ? { tenantId: tenantFilter } : {},
    include: {
      tenant: {
        select: { id: true, name: true, domain: true },
      },
    },
    orderBy: { extensionNumber: "asc" },
  })

  return NextResponse.json(extensions)
}

export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const isSuperadmin = session.user.role === "superadmin"
  const body = await req.json()
  const { extensionNumber, name, password, callerIdName, callerIdNumber, tenantId: bodyTenantId } = body

  // Determine tenant ID
  let tenantId = session.user.tenantId
  if (isSuperadmin && bodyTenantId) {
    tenantId = bodyTenantId
  }

  if (!tenantId) {
    return NextResponse.json(
      { error: "Tenant ID is required" },
      { status: 400 }
    )
  }

  if (!extensionNumber || !password) {
    return NextResponse.json(
      { error: "Extension number and password are required" },
      { status: 400 }
    )
  }

  // Check if extension already exists for this tenant
  const existing = await prisma.extension.findUnique({
    where: {
      tenantId_extensionNumber: {
        tenantId,
        extensionNumber,
      },
    },
  })

  if (existing) {
    return NextResponse.json(
      { error: "Extension already exists for this tenant" },
      { status: 400 }
    )
  }

  const extension = await prisma.extension.create({
    data: {
      extensionNumber,
      name: name || null,
      password,
      callerIdName: callerIdName || extensionNumber,
      callerIdNumber: callerIdNumber || extensionNumber,
      enabled: true,
      tenantId,
    },
    include: {
      tenant: {
        select: { id: true, name: true, domain: true },
      },
    },
  })

  return NextResponse.json(extension, { status: 201 })
}
