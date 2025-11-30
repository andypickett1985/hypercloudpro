import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

const MICROSOFT_CLIENT_ID = process.env.MICROSOFT_CLIENT_ID
const MICROSOFT_CLIENT_SECRET = process.env.MICROSOFT_CLIENT_SECRET
const MICROSOFT_REDIRECT_URI = process.env.MICROSOFT_REDIRECT_URI || 
  `${process.env.NEXTAUTH_URL}/api/microsoft365/callback`

// GET - Handle OAuth callback from Microsoft
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const code = searchParams.get("code")
    const state = searchParams.get("state")
    const error = searchParams.get("error")
    const errorDescription = searchParams.get("error_description")

    const baseUrl = process.env.NEXTAUTH_URL || ""
    const successRedirect = `${baseUrl}/dashboard/contacts?ms365=connected`
    const errorRedirect = `${baseUrl}/dashboard/contacts?ms365=error`

    // Handle OAuth errors
    if (error) {
      console.error("M365 OAuth error:", error, errorDescription)
      return NextResponse.redirect(`${errorRedirect}&message=${encodeURIComponent(errorDescription || error)}`)
    }

    if (!code || !state) {
      return NextResponse.redirect(`${errorRedirect}&message=Missing+code+or+state`)
    }

    // Decode state
    let stateData: { tenantId: string; userId: string; timestamp: number }
    try {
      stateData = JSON.parse(Buffer.from(state, "base64url").toString())
    } catch {
      return NextResponse.redirect(`${errorRedirect}&message=Invalid+state`)
    }

    // Verify state isn't too old (15 minutes max)
    if (Date.now() - stateData.timestamp > 15 * 60 * 1000) {
      return NextResponse.redirect(`${errorRedirect}&message=State+expired`)
    }

    // Exchange code for tokens
    const tokenResponse = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: MICROSOFT_CLIENT_ID!,
        client_secret: MICROSOFT_CLIENT_SECRET!,
        code,
        redirect_uri: MICROSOFT_REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    })

    if (!tokenResponse.ok) {
      const tokenError = await tokenResponse.text()
      console.error("Token exchange failed:", tokenError)
      return NextResponse.redirect(`${errorRedirect}&message=Token+exchange+failed`)
    }

    const tokens = await tokenResponse.json()
    const { access_token, refresh_token, expires_in } = tokens

    // Get user info from Microsoft Graph
    const userResponse = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    })

    let userEmail = "Unknown"
    if (userResponse.ok) {
      const userData = await userResponse.json()
      userEmail = userData.mail || userData.userPrincipalName || "Unknown"
    }

    // Calculate token expiry
    const tokenExpiry = new Date(Date.now() + (expires_in * 1000))

    // Save or update integration
    await prisma.microsoft365Integration.upsert({
      where: { tenantId: stateData.tenantId },
      create: {
        tenantId: stateData.tenantId,
        accessToken: access_token,
        refreshToken: refresh_token,
        tokenExpiry,
        userEmail,
        syncEnabled: true,
      },
      update: {
        accessToken: access_token,
        refreshToken: refresh_token,
        tokenExpiry,
        userEmail,
        syncEnabled: true,
      },
    })

    return NextResponse.redirect(successRedirect)
  } catch (error) {
    console.error("M365 callback error:", error)
    const baseUrl = process.env.NEXTAUTH_URL || ""
    return NextResponse.redirect(`${baseUrl}/dashboard/contacts?ms365=error&message=Unexpected+error`)
  }
}

