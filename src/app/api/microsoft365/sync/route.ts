import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/db"

const MICROSOFT_CLIENT_ID = process.env.MICROSOFT_CLIENT_ID
const MICROSOFT_CLIENT_SECRET = process.env.MICROSOFT_CLIENT_SECRET

interface M365Contact {
  id: string
  displayName?: string
  givenName?: string
  surname?: string
  companyName?: string
  emailAddresses?: Array<{ address: string }>
  businessPhones?: string[]
  mobilePhone?: string
  homePhones?: string[]
}

// Helper to refresh access token if expired
async function refreshTokenIfNeeded(integration: {
  id: string
  accessToken: string
  refreshToken: string
  tokenExpiry: Date
}) {
  // Check if token expires within 5 minutes
  const expiresAt = new Date(integration.tokenExpiry).getTime()
  const now = Date.now()
  
  if (expiresAt - now > 5 * 60 * 1000) {
    // Token still valid
    return integration.accessToken
  }

  // Refresh the token
  const response = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: MICROSOFT_CLIENT_ID!,
      client_secret: MICROSOFT_CLIENT_SECRET!,
      refresh_token: integration.refreshToken,
      grant_type: "refresh_token",
    }),
  })

  if (!response.ok) {
    throw new Error("Failed to refresh token")
  }

  const tokens = await response.json()
  const { access_token, refresh_token, expires_in } = tokens
  const tokenExpiry = new Date(Date.now() + (expires_in * 1000))

  // Update stored tokens
  await prisma.microsoft365Integration.update({
    where: { id: integration.id },
    data: {
      accessToken: access_token,
      refreshToken: refresh_token || integration.refreshToken,
      tokenExpiry,
    },
  })

  return access_token
}

// Helper to fetch all contacts with pagination
async function fetchAllContacts(accessToken: string): Promise<M365Contact[]> {
  const allContacts: M365Contact[] = []
  let nextLink: string | null = "https://graph.microsoft.com/v1.0/me/contacts?$top=100&$select=id,displayName,givenName,surname,companyName,emailAddresses,businessPhones,mobilePhone,homePhones"

  while (nextLink) {
    const response = await fetch(nextLink, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    if (!response.ok) {
      const error = await response.text()
      console.error("Failed to fetch contacts:", error)
      throw new Error("Failed to fetch contacts from Microsoft 365")
    }

    const data = await response.json()
    allContacts.push(...(data.value || []))
    nextLink = data["@odata.nextLink"] || null
  }

  return allContacts
}

// Helper to normalize phone number
function normalizePhone(phone: string | undefined | null): string | null {
  if (!phone) return null
  return phone.replace(/[\s\-\(\)\.]/g, "")
}

// POST - Sync contacts from Microsoft 365
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can sync
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    // Get integration
    const integration = await prisma.microsoft365Integration.findUnique({
      where: { tenantId },
    })

    if (!integration) {
      return NextResponse.json(
        { error: "Microsoft 365 not connected" },
        { status: 400 }
      )
    }

    // Refresh token if needed
    let accessToken: string
    try {
      accessToken = await refreshTokenIfNeeded(integration)
    } catch (error) {
      return NextResponse.json(
        { error: "Token refresh failed. Please reconnect Microsoft 365." },
        { status: 401 }
      )
    }

    // Fetch contacts from Microsoft Graph
    const m365Contacts = await fetchAllContacts(accessToken)

    // Process contacts
    const results = {
      total: m365Contacts.length,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [] as string[],
    }

    for (const m365Contact of m365Contacts) {
      try {
        // Get primary phone (prefer mobile, then business, then home)
        const phone = normalizePhone(
          m365Contact.mobilePhone ||
          m365Contact.businessPhones?.[0] ||
          m365Contact.homePhones?.[0]
        )

        // Skip contacts without phone numbers
        if (!phone) {
          results.skipped++
          continue
        }

        // Get name
        const firstName = m365Contact.givenName || 
          m365Contact.displayName?.split(" ")[0] || 
          "Unknown"
        const lastName = m365Contact.surname ||
          (m365Contact.displayName?.split(" ").slice(1).join(" ")) ||
          null

        // Get email
        const email = m365Contact.emailAddresses?.[0]?.address || null

        // Get alternative phone
        const phoneAlt = normalizePhone(
          m365Contact.businessPhones?.[1] ||
          (m365Contact.mobilePhone ? m365Contact.businessPhones?.[0] : null) ||
          m365Contact.homePhones?.[0]
        )

        // Check if contact already exists (by externalId or phone)
        const existing = await prisma.contact.findFirst({
          where: {
            tenantId,
            OR: [
              { externalId: m365Contact.id },
              { phoneNumber: phone },
            ],
          },
        })

        if (existing) {
          // Update existing contact if it's from M365
          if (existing.source === "microsoft365") {
            await prisma.contact.update({
              where: { id: existing.id },
              data: {
                firstName,
                lastName,
                company: m365Contact.companyName || null,
                phoneNumber: phone,
                phoneAlt,
                email,
                externalId: m365Contact.id,
              },
            })
            results.updated++
          } else {
            results.skipped++
          }
        } else {
          // Create new contact
          await prisma.contact.create({
            data: {
              firstName,
              lastName,
              company: m365Contact.companyName || null,
              phoneNumber: phone,
              phoneAlt,
              email,
              source: "microsoft365",
              externalId: m365Contact.id,
              tenantId,
            },
          })
          results.created++
        }
      } catch (error: any) {
        results.errors.push(error.message)
      }
    }

    // Update last sync time
    await prisma.microsoft365Integration.update({
      where: { tenantId },
      data: { lastSyncAt: new Date() },
    })

    return NextResponse.json(results)
  } catch (error) {
    console.error("M365 sync error:", error)
    return NextResponse.json({ error: "Failed to sync contacts" }, { status: 500 })
  }
}

