import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET() {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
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

  return NextResponse.json(tenants)
}

export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await req.json()
  const { name, domain, outboundProviderId, failoverProviderId } = body

  if (!name || !domain) {
    return NextResponse.json(
      { error: "Name and domain are required" },
      { status: 400 }
    )
  }

  // Check if domain already exists
  const existing = await prisma.tenant.findUnique({ where: { domain } })
  if (existing) {
    return NextResponse.json(
      { error: "Domain already exists" },
      { status: 400 }
    )
  }

  const tenant = await prisma.tenant.create({
    data: {
      name,
      domain,
      enabled: true,
      outboundProviderId: outboundProviderId || null,
      failoverProviderId: failoverProviderId || null,
    },
    include: {
      outboundProvider: {
        select: { id: true, name: true },
      },
      failoverProvider: {
        select: { id: true, name: true },
      },
    },
  })

  return NextResponse.json(tenant, { status: 201 })
}

