import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/db"

// Microsoft Graph API configuration
const MICROSOFT_CLIENT_ID = process.env.MICROSOFT_CLIENT_ID
const MICROSOFT_CLIENT_SECRET = process.env.MICROSOFT_CLIENT_SECRET
const MICROSOFT_REDIRECT_URI = process.env.MICROSOFT_REDIRECT_URI || 
  `${process.env.NEXTAUTH_URL}/api/microsoft365/callback`

// Required scopes for contact access
const SCOPES = [
  "offline_access",
  "User.Read",
  "Contacts.Read",
  "People.Read",
].join(" ")

// GET - Get current Microsoft 365 integration status
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can manage integrations
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    const integration = await prisma.microsoft365Integration.findUnique({
      where: { tenantId },
      select: {
        id: true,
        userEmail: true,
        lastSyncAt: true,
        syncEnabled: true,
        tokenExpiry: true,
        createdAt: true,
      },
    })

    if (!integration) {
      return NextResponse.json({ connected: false })
    }

    // Check if token is expired
    const isExpired = new Date(integration.tokenExpiry) < new Date()

    return NextResponse.json({
      connected: true,
      userEmail: integration.userEmail,
      lastSyncAt: integration.lastSyncAt,
      syncEnabled: integration.syncEnabled,
      tokenExpired: isExpired,
      createdAt: integration.createdAt,
    })
  } catch (error) {
    console.error("M365 status error:", error)
    return NextResponse.json({ error: "Failed to get status" }, { status: 500 })
  }
}

// POST - Initiate OAuth flow (returns auth URL)
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can connect M365
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (!MICROSOFT_CLIENT_ID) {
      return NextResponse.json(
        { error: "Microsoft 365 integration not configured" },
        { status: 500 }
      )
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    // Build OAuth authorization URL
    const state = Buffer.from(JSON.stringify({
      tenantId,
      userId: session.user.id,
      timestamp: Date.now(),
    })).toString("base64url")

    const authUrl = new URL("https://login.microsoftonline.com/common/oauth2/v2.0/authorize")
    authUrl.searchParams.set("client_id", MICROSOFT_CLIENT_ID)
    authUrl.searchParams.set("response_type", "code")
    authUrl.searchParams.set("redirect_uri", MICROSOFT_REDIRECT_URI)
    authUrl.searchParams.set("response_mode", "query")
    authUrl.searchParams.set("scope", SCOPES)
    authUrl.searchParams.set("state", state)
    authUrl.searchParams.set("prompt", "consent")

    return NextResponse.json({ authUrl: authUrl.toString() })
  } catch (error) {
    console.error("M365 auth initiate error:", error)
    return NextResponse.json({ error: "Failed to initiate auth" }, { status: 500 })
  }
}

// DELETE - Disconnect Microsoft 365 integration
export async function DELETE(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admin and superadmin can disconnect
    if (session.user.role === "user") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tenantId = session.user.tenantId
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 })
    }

    // Delete integration
    await prisma.microsoft365Integration.delete({
      where: { tenantId },
    }).catch(() => {
      // Ignore if doesn't exist
    })

    // Optionally delete contacts synced from M365
    const { searchParams } = new URL(req.url)
    const deleteContacts = searchParams.get("deleteContacts") === "true"
    
    if (deleteContacts) {
      await prisma.contact.deleteMany({
        where: {
          tenantId,
          source: "microsoft365",
        },
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("M365 disconnect error:", error)
    return NextResponse.json({ error: "Failed to disconnect" }, { status: 500 })
  }
}

