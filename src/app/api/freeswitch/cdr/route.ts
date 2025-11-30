import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

// FreeSWITCH xml_cdr webhook endpoint
// This endpoint receives CDR data from FreeSWITCH after each call

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || ""
    let cdrData: Record<string, string> = {}

    if (contentType.includes("application/x-www-form-urlencoded")) {
      // URL-encoded data (default xml_cdr format)
      const formData = await req.formData()
      const cdrParam = formData.get("cdr")
      
      if (cdrParam && typeof cdrParam === "string") {
        // Parse URL-encoded XML CDR
        const decoded = decodeURIComponent(cdrParam)
        cdrData = parseXmlCdr(decoded)
      }
    } else if (contentType.includes("text/xml") || contentType.includes("application/xml")) {
      // Raw XML data
      const xmlText = await req.text()
      cdrData = parseXmlCdr(xmlText)
    } else {
      // Try to parse as text
      const text = await req.text()
      if (text.includes("<cdr")) {
        cdrData = parseXmlCdr(text)
      } else {
        // Try URL-decode
        const decoded = decodeURIComponent(text.replace(/^cdr=/, ""))
        cdrData = parseXmlCdr(decoded)
      }
    }

    if (!cdrData.uuid) {
      console.error("CDR webhook: No UUID found in CDR data")
      return NextResponse.json({ error: "Invalid CDR data" }, { status: 400 })
    }

    // Determine call direction
    let direction = "internal"
    const callerNumber = cdrData.caller_id_number || ""
    const destNumber = cdrData.destination_number || ""
    
    // Simple heuristics for direction
    if (callerNumber.length > 6 && destNumber.length <= 4) {
      direction = "inbound"
    } else if (callerNumber.length <= 4 && destNumber.length > 6) {
      direction = "outbound"
    } else if (callerNumber.length <= 4 && destNumber.length <= 4) {
      direction = "internal"
    }

    // Try to find tenant based on caller or destination extension
    let tenantId: string | null = null
    
    // Check if caller is an extension
    if (callerNumber && callerNumber.length <= 6) {
      const callerExt = await prisma.extension.findFirst({
        where: { extensionNumber: callerNumber },
        select: { tenantId: true }
      })
      if (callerExt) {
        tenantId = callerExt.tenantId
      }
    }
    
    // Check destination if no tenant found yet
    if (!tenantId && destNumber && destNumber.length <= 6) {
      const destExt = await prisma.extension.findFirst({
        where: { extensionNumber: destNumber },
        select: { tenantId: true }
      })
      if (destExt) {
        tenantId = destExt.tenantId
      }
    }

    // Parse timestamps
    const startTime = parseTimestamp(cdrData.start_stamp || cdrData.start_epoch)
    const answerTime = parseTimestamp(cdrData.answer_stamp || cdrData.answer_epoch)
    const endTime = parseTimestamp(cdrData.end_stamp || cdrData.end_epoch)

    // Determine if answered
    const answered = !!answerTime && cdrData.hangup_cause !== "ORIGINATOR_CANCEL" && 
                     cdrData.hangup_cause !== "NO_ANSWER" && cdrData.hangup_cause !== "USER_BUSY"

    // Create or update call record
    const callRecord = await prisma.callRecord.upsert({
      where: { uuid: cdrData.uuid },
      create: {
        uuid: cdrData.uuid,
        callerIdName: cdrData.caller_id_name || null,
        callerIdNumber: callerNumber || null,
        callerExtension: callerNumber.length <= 4 ? callerNumber : null,
        destinationNumber: destNumber,
        direction,
        context: cdrData.context || null,
        startTime: startTime || new Date(),
        answerTime,
        endTime,
        duration: parseInt(cdrData.duration || "0", 10),
        billsec: parseInt(cdrData.billsec || "0", 10),
        hangupCause: cdrData.hangup_cause || null,
        answered,
        readCodec: cdrData.read_codec || null,
        writeCodec: cdrData.write_codec || null,
        tenantId,
      },
      update: {
        answerTime,
        endTime,
        duration: parseInt(cdrData.duration || "0", 10),
        billsec: parseInt(cdrData.billsec || "0", 10),
        hangupCause: cdrData.hangup_cause || null,
        answered,
        readCodec: cdrData.read_codec || null,
        writeCodec: cdrData.write_codec || null,
      },
    })

    console.log(`CDR saved: ${callRecord.uuid} - ${callerNumber} -> ${destNumber} (${direction}, ${answered ? "answered" : "missed"})`)

    return NextResponse.json({ success: true, id: callRecord.id })
  } catch (error) {
    console.error("CDR webhook error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process CDR" },
      { status: 500 }
    )
  }
}

// Simple XML parser for FreeSWITCH CDR
function parseXmlCdr(xml: string): Record<string, string> {
  const result: Record<string, string> = {}
  
  // Extract variables section
  const variablesMatch = xml.match(/<variables>([\s\S]*?)<\/variables>/)
  if (variablesMatch) {
    const variablesXml = variablesMatch[1]
    // Match individual variable elements
    const varRegex = /<([^>]+)>([^<]*)<\/\1>/g
    let match
    while ((match = varRegex.exec(variablesXml)) !== null) {
      result[match[1]] = match[2]
    }
  }

  // Extract channel data
  const channelMatch = xml.match(/<channel_data>([\s\S]*?)<\/channel_data>/)
  if (channelMatch) {
    const channelXml = channelMatch[1]
    const varRegex = /<([^>]+)>([^<]*)<\/\1>/g
    let match
    while ((match = varRegex.exec(channelXml)) !== null) {
      result[match[1]] = match[2]
    }
  }

  // Extract call stats
  const callStatsMatch = xml.match(/<callflow[^>]*>([\s\S]*?)<\/callflow>/)
  if (callStatsMatch) {
    const callflowXml = callStatsMatch[1]
    // Get caller profile
    const callerMatch = callflowXml.match(/<caller_profile>([\s\S]*?)<\/caller_profile>/)
    if (callerMatch) {
      const callerXml = callerMatch[1]
      const varRegex = /<([^>]+)>([^<]*)<\/\1>/g
      let match
      while ((match = varRegex.exec(callerXml)) !== null) {
        if (!result[match[1]]) {
          result[match[1]] = match[2]
        }
      }
    }
  }

  // Direct field extraction for common fields
  const fields = [
    "uuid", "caller_id_name", "caller_id_number", "destination_number",
    "context", "start_stamp", "answer_stamp", "end_stamp", "start_epoch",
    "answer_epoch", "end_epoch", "duration", "billsec", "hangup_cause",
    "read_codec", "write_codec", "accountcode"
  ]

  for (const field of fields) {
    if (!result[field]) {
      const regex = new RegExp(`<${field}>([^<]*)</${field}>`)
      const match = xml.match(regex)
      if (match) {
        result[field] = match[1]
      }
    }
  }

  return result
}

function parseTimestamp(value: string | undefined): Date | null {
  if (!value) return null
  
  // If it's a Unix epoch
  if (/^\d+$/.test(value)) {
    const epoch = parseInt(value, 10)
    // Handle microseconds
    if (epoch > 1000000000000) {
      return new Date(epoch / 1000)
    }
    return new Date(epoch * 1000)
  }
  
  // Try to parse as date string
  const date = new Date(value)
  return isNaN(date.getTime()) ? null : date
}

// Also support GET for testing
export async function GET() {
  return NextResponse.json({ 
    status: "ok", 
    message: "FreeSWITCH CDR webhook endpoint ready" 
  })
}


