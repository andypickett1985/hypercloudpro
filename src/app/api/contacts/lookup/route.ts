import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

// GET - Lookup contact by phone number (used by FreeSWITCH dialplan)
// This endpoint does NOT require authentication as it's called by FreeSWITCH
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const number = searchParams.get("number")
    const tenantId = searchParams.get("tenantId")
    const domain = searchParams.get("domain")

    if (!number) {
      return NextResponse.json({ error: "Phone number required" }, { status: 400 })
    }

    if (!tenantId && !domain) {
      return NextResponse.json({ error: "Tenant ID or domain required" }, { status: 400 })
    }

    // Resolve tenant ID from domain if needed
    let resolvedTenantId = tenantId
    if (!resolvedTenantId && domain) {
      const tenant = await prisma.tenant.findUnique({
        where: { domain },
        select: { id: true, callerIdLookupEnabled: true },
      })
      if (!tenant) {
        return NextResponse.json({ found: false })
      }
      // Check if caller ID lookup is enabled for this tenant
      if (!tenant.callerIdLookupEnabled) {
        return NextResponse.json({ found: false, lookupDisabled: true })
      }
      resolvedTenantId = tenant.id
    } else if (resolvedTenantId) {
      // Check if caller ID lookup is enabled
      const tenant = await prisma.tenant.findUnique({
        where: { id: resolvedTenantId },
        select: { callerIdLookupEnabled: true },
      })
      if (!tenant?.callerIdLookupEnabled) {
        return NextResponse.json({ found: false, lookupDisabled: true })
      }
    }

    // Normalize the number (remove common formatting)
    const normalizedNumber = number.replace(/[\s\-\(\)]/g, "")
    
    // Try to find contact by phone number
    // We try multiple formats to maximize match rate
    const contact = await prisma.contact.findFirst({
      where: {
        tenantId: resolvedTenantId!,
        OR: [
          { phoneNumber: normalizedNumber },
          { phoneNumber: `+${normalizedNumber}` },
          { phoneNumber: normalizedNumber.replace(/^\+/, "") },
          { phoneAlt: normalizedNumber },
          { phoneAlt: `+${normalizedNumber}` },
          { phoneAlt: normalizedNumber.replace(/^\+/, "") },
          // Also try without leading 0 for UK numbers
          ...(normalizedNumber.startsWith("0") ? [
            { phoneNumber: `+44${normalizedNumber.slice(1)}` },
            { phoneAlt: `+44${normalizedNumber.slice(1)}` },
          ] : []),
          // Also try with leading 0 for UK numbers in +44 format
          ...(normalizedNumber.startsWith("+44") ? [
            { phoneNumber: `0${normalizedNumber.slice(3)}` },
            { phoneAlt: `0${normalizedNumber.slice(3)}` },
          ] : []),
        ],
      },
      select: {
        firstName: true,
        lastName: true,
        company: true,
        phoneNumber: true,
      },
    })

    if (!contact) {
      return NextResponse.json({ found: false })
    }

    // Build display name
    let displayName = contact.firstName
    if (contact.lastName) {
      displayName += ` ${contact.lastName}`
    }
    if (contact.company) {
      displayName += ` (${contact.company})`
    }

    return NextResponse.json({
      found: true,
      name: displayName,
      firstName: contact.firstName,
      lastName: contact.lastName,
      company: contact.company,
    })
  } catch (error) {
    console.error("Contact lookup error:", error)
    return NextResponse.json({ found: false, error: "Lookup failed" }, { status: 500 })
  }
}

