import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get("tenantId")

    // Determine which tenant to query
    let queryTenantId: string | undefined
    
    if (session.user.role === "superadmin") {
      queryTenantId = tenantId || undefined
    } else {
      queryTenantId = session.user.tenantId || undefined
    }

    const phoneNumbers = await prisma.phoneNumber.findMany({
      where: queryTenantId ? { tenantId: queryTenantId } : undefined,
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        timeCondition: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(phoneNumbers)
  } catch (error) {
    console.error("Error fetching phone numbers:", error)
    return NextResponse.json(
      { error: "Failed to fetch phone numbers" },
      { status: 500 }
    )
  }
}

export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    const { 
      number, 
      name, 
      description,
      callerIdPrefix, 
      callerIdName, 
      routeType, 
      routeDestination,
      timeConditionId,
      tenantId,
      bulk // For bulk import: array of { number, name }
    } = body

    // Determine tenant
    let targetTenantId: string
    
    if (session.user.role === "superadmin" && tenantId) {
      targetTenantId = tenantId
    } else if (session.user.tenantId) {
      targetTenantId = session.user.tenantId
    } else {
      return NextResponse.json({ error: "Tenant required" }, { status: 400 })
    }

    // Handle bulk import
    if (bulk && Array.isArray(bulk)) {
      const results = []
      const errors = []

      for (const item of bulk) {
        try {
          // Normalize number (remove spaces, ensure + prefix for international)
          const normalizedNumber = normalizePhoneNumber(item.number)
          
          const created = await prisma.phoneNumber.create({
            data: {
              number: normalizedNumber,
              name: item.name || null,
              description: item.description || null,
              routeType: "extension",
              tenantId: targetTenantId,
            },
          })
          results.push(created)
        } catch (err) {
          errors.push({ number: item.number, error: "Failed to create" })
        }
      }

      return NextResponse.json({ 
        success: true, 
        created: results.length, 
        errors 
      })
    }

    // Single number creation
    if (!number) {
      return NextResponse.json({ error: "Number required" }, { status: 400 })
    }

    const normalizedNumber = normalizePhoneNumber(number)

    // Check for duplicate
    const existing = await prisma.phoneNumber.findFirst({
      where: { 
        tenantId: targetTenantId,
        number: normalizedNumber 
      }
    })

    if (existing) {
      return NextResponse.json(
        { error: "Number already exists for this tenant" },
        { status: 409 }
      )
    }

    const phoneNumber = await prisma.phoneNumber.create({
      data: {
        number: normalizedNumber,
        name: name || null,
        description: description || null,
        callerIdPrefix: callerIdPrefix || null,
        callerIdName: callerIdName || null,
        routeType: routeType || "extension",
        routeDestination: routeDestination || null,
        timeConditionId: timeConditionId || null,
        tenantId: targetTenantId,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        timeCondition: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return NextResponse.json(phoneNumber, { status: 201 })
  } catch (error) {
    console.error("Error creating phone number:", error)
    return NextResponse.json(
      { error: "Failed to create phone number" },
      { status: 500 }
    )
  }
}

function normalizePhoneNumber(number: string): string {
  // Remove spaces, dashes, parentheses
  let normalized = number.replace(/[\s\-\(\)]/g, "")
  
  // If starts with 00, replace with +
  if (normalized.startsWith("00")) {
    normalized = "+" + normalized.slice(2)
  }
  
  // If doesn't start with +, add it (assuming international format needed)
  if (!normalized.startsWith("+")) {
    // Could be local format - keep as is or add country code
    // For now, just keep as is
  }
  
  return normalized
}


