import { NextRequest, NextResponse } from "next/server"
import { processWebhookEvent } from "@/lib/esl-service"

// FreeSWITCH ESL event webhook endpoint
// Configure FreeSWITCH mod_event_socket to POST events here
// Or use mod_http_cache / mod_curl to send events

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || ""
    let eventData: Record<string, string>

    if (contentType.includes("application/json")) {
      eventData = await req.json()
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      const formData = await req.formData()
      eventData = Object.fromEntries(
        Array.from(formData.entries()).map(([key, value]) => [key, String(value)])
      )
    } else if (contentType.includes("text/plain")) {
      // Parse FreeSWITCH event format (key: value pairs)
      const text = await req.text()
      eventData = {}
      for (const line of text.split("\n")) {
        const colonIndex = line.indexOf(":")
        if (colonIndex > 0) {
          const key = line.substring(0, colonIndex).trim()
          const value = line.substring(colonIndex + 1).trim()
          eventData[key] = value
        }
      }
    } else {
      return NextResponse.json({ error: "Unsupported content type" }, { status: 415 })
    }

    // Process the event
    processWebhookEvent(eventData)

    return NextResponse.json({ status: "ok" })
  } catch (error) {
    console.error("Error processing ESL event:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// Health check
export async function GET() {
  return NextResponse.json({
    status: "ok",
    message: "FreeSWITCH event webhook endpoint ready",
  })
}

