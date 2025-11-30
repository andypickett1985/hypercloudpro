import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { flowToDialplan, actionsToXml } from "@/lib/flow-to-dialplan"
import type { Node, Edge } from "reactflow"

// FreeSWITCH dialplan endpoint for inbound and outbound call routing
// Called by mod_xml_curl when processing calls

// Helper function to look up contact name by phone number
async function lookupContactName(
  callerNumber: string,
  tenantId: string
): Promise<string | null> {
  try {
    // Normalize the number
    const normalizedNumber = callerNumber.replace(/[\s\-\(\)]/g, "")
    
    // Try to find contact
    const contact = await prisma.contact.findFirst({
      where: {
        tenantId,
        OR: [
          { phoneNumber: normalizedNumber },
          { phoneNumber: `+${normalizedNumber}` },
          { phoneNumber: normalizedNumber.replace(/^\+/, "") },
          { phoneAlt: normalizedNumber },
          { phoneAlt: `+${normalizedNumber}` },
          { phoneAlt: normalizedNumber.replace(/^\+/, "") },
          // UK number formats
          ...(normalizedNumber.startsWith("0") ? [
            { phoneNumber: `+44${normalizedNumber.slice(1)}` },
            { phoneAlt: `+44${normalizedNumber.slice(1)}` },
          ] : []),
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
      },
    })

    if (!contact) return null

    // Build display name
    let displayName = contact.firstName
    if (contact.lastName) {
      displayName += ` ${contact.lastName}`
    }
    if (contact.company) {
      displayName += ` (${contact.company})`
    }

    return displayName
  } catch (error) {
    console.error("Contact lookup error:", error)
    return null
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    
    // FreeSWITCH sends these variables
    const destinationNumber = formData.get("Caller-Destination-Number") as string
    const callerIdNumber = formData.get("Caller-Caller-ID-Number") as string
    const callerIdName = formData.get("Caller-Caller-ID-Name") as string
    const context = formData.get("Caller-Context") as string
    const direction = formData.get("Call-Direction") as string
    const domain = formData.get("variable_domain_name") as string
    const userName = formData.get("variable_user_name") as string

    console.log(`Dialplan request: ${callerIdNumber} -> ${destinationNumber} (${direction}, context: ${context})`)

    // Check if destination is an IVR extension (9xxx range or direct IVR call)
    if (context && context !== "public" && isIvrExtension(destinationNumber)) {
      const ivrResult = await handleIvrCall(destinationNumber, callerIdNumber, callerIdName, domain)
      if (ivrResult) {
        return ivrResult
      }
    }

    // Check if destination is a Call Group extension (8xxx range)
    if (context && context !== "public" && isCallGroupExtension(destinationNumber)) {
      const cgResult = await handleCallGroupCall(destinationNumber, callerIdNumber, callerIdName, domain)
      if (cgResult) {
        return cgResult
      }
    }

    // Handle outbound calls from extensions
    if (context && context !== "public" && isExternalNumber(destinationNumber)) {
      return handleOutboundCall(
        destinationNumber,
        callerIdNumber,
        callerIdName,
        domain,
        userName
      )
    }

    // Only handle inbound calls to DIDs
    if (direction !== "inbound" && context !== "public") {
      return new NextResponse(notFoundXml(), {
        headers: { "Content-Type": "text/xml" },
      })
    }

    // Look up the phone number in our database
    // Try exact match first, then try without + prefix
    const phoneNumber = await prisma.phoneNumber.findFirst({
      where: {
        OR: [
          { number: destinationNumber },
          { number: `+${destinationNumber}` },
          { number: destinationNumber.replace(/^\+/, "") },
        ],
        enabled: true,
      },
      include: {
        tenant: {
          select: {
            id: true,
            domain: true,
            callerIdLookupEnabled: true,
          },
        },
        timeCondition: {
          include: {
            periods: true,
            holidays: true,
          },
        },
        callFlow: true,
      },
    })

    if (!phoneNumber) {
      console.log(`No matching phone number found for: ${destinationNumber}`)
      return new NextResponse(notFoundXml(), {
        headers: { "Content-Type": "text/xml" },
      })
    }

    console.log(`Found phone number: ${phoneNumber.number} -> ${phoneNumber.routeType}:${phoneNumber.routeDestination}`)

    // Perform contact lookup if enabled for tenant
    let effectiveCallerIdName = callerIdName
    if (phoneNumber.tenant?.callerIdLookupEnabled && callerIdNumber) {
      const contactName = await lookupContactName(callerIdNumber, phoneNumber.tenant.id)
      if (contactName) {
        effectiveCallerIdName = contactName
        console.log(`Contact lookup: ${callerIdNumber} -> ${contactName}`)
      }
    }

    // Check time condition if one is assigned
    let effectiveRouteType = phoneNumber.routeType
    let effectiveRouteDestination = phoneNumber.routeDestination

    if (phoneNumber.timeCondition && phoneNumber.timeCondition.enabled) {
      const inHours = checkIfInHours(phoneNumber.timeCondition)
      console.log(`Time condition "${phoneNumber.timeCondition.name}": ${inHours ? "IN HOURS" : "OUT OF HOURS"}`)

      if (inHours) {
        // Apply match action
        if (phoneNumber.timeCondition.matchAction !== "continue") {
          effectiveRouteType = phoneNumber.timeCondition.matchAction
          effectiveRouteDestination = phoneNumber.timeCondition.matchDestination
        }
      } else {
        // Apply no-match action
        if (phoneNumber.timeCondition.noMatchAction !== "continue") {
          effectiveRouteType = phoneNumber.timeCondition.noMatchAction
          effectiveRouteDestination = phoneNumber.timeCondition.noMatchDestination
        }
      }
    }

    // Handle call flow routing
    if (effectiveRouteType === "call_flow" && phoneNumber.callFlow && phoneNumber.callFlow.enabled) {
      console.log(`Routing via call flow: ${phoneNumber.callFlow.name}`)
      
      const xml = buildCallFlowDialplanXml(
        phoneNumber,
        phoneNumber.callFlow,
        callerIdNumber,
        effectiveCallerIdName
      )
      
      return new NextResponse(xml, {
        headers: { "Content-Type": "text/xml" },
      })
    }

    // Build the standard dialplan XML
    const xml = buildDialplanXml(
      {
        ...phoneNumber,
        routeType: effectiveRouteType,
        routeDestination: effectiveRouteDestination,
      },
      callerIdNumber,
      effectiveCallerIdName
    )

    return new NextResponse(xml, {
      headers: { "Content-Type": "text/xml" },
    })
  } catch (error) {
    console.error("Dialplan error:", error)
    return new NextResponse(notFoundXml(), {
      headers: { "Content-Type": "text/xml" },
    })
  }
}

// Check if currently in hours for a time condition
function checkIfInHours(
  timeCondition: {
    periods: { dayOfWeek: number; startTime: string; endTime: string }[]
    holidays: { date: Date; recurring: boolean }[]
  }
): boolean {
  // Use UK timezone
  const now = new Date()
  const ukTime = new Date(now.toLocaleString("en-US", { timeZone: "Europe/London" }))
  const currentDay = ukTime.getDay()
  const currentTime = `${ukTime.getHours().toString().padStart(2, "0")}:${ukTime.getMinutes().toString().padStart(2, "0")}`

  // Check if today is a holiday
  const today = new Date(ukTime.getFullYear(), ukTime.getMonth(), ukTime.getDate())
  
  for (const holiday of timeCondition.holidays) {
    const holidayDate = new Date(holiday.date)
    
    if (holiday.recurring) {
      // For recurring holidays, only compare month and day
      if (
        holidayDate.getMonth() === today.getMonth() &&
        holidayDate.getDate() === today.getDate()
      ) {
        return false // Holiday = out of hours
      }
    } else {
      // For non-recurring, compare full date
      if (
        holidayDate.getFullYear() === today.getFullYear() &&
        holidayDate.getMonth() === today.getMonth() &&
        holidayDate.getDate() === today.getDate()
      ) {
        return false // Holiday = out of hours
      }
    }
  }

  // Check if current time falls within any period for today
  for (const period of timeCondition.periods) {
    if (period.dayOfWeek === currentDay) {
      if (currentTime >= period.startTime && currentTime <= period.endTime) {
        return true
      }
    }
  }

  return false
}

// Build dialplan XML for a call flow
function buildCallFlowDialplanXml(
  phoneNumber: {
    id: string
    number: string
    name: string | null
    callerIdPrefix: string | null
    callerIdName: string | null
    tenant: { domain: string } | null
  },
  callFlow: {
    id: string
    name: string
    nodes: unknown
    edges: unknown
  },
  callerIdNumber: string,
  callerIdName: string
): string {
  const domain = phoneNumber.tenant?.domain || "default"
  
  // Apply caller ID modifications
  let effectiveCallerName = callerIdName || callerIdNumber
  
  if (phoneNumber.callerIdPrefix) {
    effectiveCallerName = `${phoneNumber.callerIdPrefix} ${effectiveCallerName}`
  }
  
  if (phoneNumber.callerIdName) {
    effectiveCallerName = phoneNumber.callerIdName
  }

  // Convert flow to dialplan actions
  const nodes = callFlow.nodes as Node[]
  const edges = callFlow.edges as Edge[]
  const actions = flowToDialplan(nodes, edges, callFlow.id, domain)
  
  // Generate the action XML
  let actionsXml = `
        <action application="log" data="INFO Call Flow: ${escapeXml(callFlow.name)} (${callFlow.id})"/>
        <action application="set" data="domain_name=${domain}"/>
        <action application="set" data="effective_caller_id_name=${escapeXml(effectiveCallerName)}"/>
        <action application="set" data="effective_caller_id_number=${callerIdNumber}"/>
        <action application="set" data="hangup_after_bridge=true"/>
        <action application="set" data="continue_on_fail=true"/>`
  
  // Add actions from the flow
  for (const action of actions) {
    if (action.data) {
      actionsXml += `
        <action application="${escapeXml(action.app)}" data="${escapeXml(action.data)}"/>`
    } else {
      actionsXml += `
        <action application="${escapeXml(action.app)}"/>`
    }
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<document type="freeswitch/xml">
  <section name="dialplan" description="Call Flow Routing">
    <context name="public">
      <extension name="call-flow-${callFlow.id}">
        <condition field="destination_number" expression="^${escapeRegex(phoneNumber.number)}$|^${escapeRegex(phoneNumber.number.replace(/^\+/, ""))}$">
          ${actionsXml}
        </condition>
      </extension>
    </context>
  </section>
</document>`
}

function buildDialplanXml(
  phoneNumber: {
    id: string
    number: string
    name: string | null
    callerIdPrefix: string | null
    callerIdName: string | null
    routeType: string
    routeDestination: string | null
    tenant: { domain: string } | null
  },
  callerIdNumber: string,
  callerIdName: string
): string {
  const domain = phoneNumber.tenant?.domain || "default"
  
  // Apply caller ID modifications
  let effectiveCallerName = callerIdName || callerIdNumber
  
  if (phoneNumber.callerIdPrefix) {
    effectiveCallerName = `${phoneNumber.callerIdPrefix} ${effectiveCallerName}`
  }
  
  if (phoneNumber.callerIdName) {
    effectiveCallerName = phoneNumber.callerIdName
  }

  // Build actions based on route type
  let routeActions = ""
  
  if (phoneNumber.routeType === "extension" && phoneNumber.routeDestination) {
    // Route to internal extension
    routeActions = `
        <action application="set" data="domain_name=${domain}"/>
        <action application="set" data="effective_caller_id_name=${escapeXml(effectiveCallerName)}"/>
        <action application="set" data="effective_caller_id_number=${callerIdNumber}"/>
        <action application="set" data="call_timeout=30"/>
        <action application="set" data="hangup_after_bridge=true"/>
        <action application="set" data="continue_on_fail=true"/>
        <action application="bridge" data="user/${phoneNumber.routeDestination}@${domain}"/>
        <action application="answer"/>
        <action application="voicemail" data="default ${domain} ${phoneNumber.routeDestination}"/>
    `
  } else if (phoneNumber.routeType === "forward" && phoneNumber.routeDestination) {
    // Forward to external number
    routeActions = `
        <action application="set" data="effective_caller_id_name=${escapeXml(effectiveCallerName)}"/>
        <action application="set" data="effective_caller_id_number=${callerIdNumber}"/>
        <action application="set" data="hangup_after_bridge=true"/>
        <action application="bridge" data="sofia/gateway/default/${phoneNumber.routeDestination}"/>
    `
  } else if (phoneNumber.routeType === "voicemail" && phoneNumber.routeDestination) {
    // Route directly to voicemail
    routeActions = `
        <action application="set" data="domain_name=${domain}"/>
        <action application="set" data="effective_caller_id_name=${escapeXml(effectiveCallerName)}"/>
        <action application="set" data="effective_caller_id_number=${callerIdNumber}"/>
        <action application="answer"/>
        <action application="voicemail" data="default ${domain} ${phoneNumber.routeDestination}"/>
    `
  } else if (phoneNumber.routeType === "ivr" && phoneNumber.routeDestination) {
    // Route to IVR menu
    routeActions = `
        <action application="set" data="domain_name=${domain}"/>
        <action application="set" data="effective_caller_id_name=${escapeXml(effectiveCallerName)}"/>
        <action application="set" data="effective_caller_id_number=${callerIdNumber}"/>
        <action application="transfer" data="${phoneNumber.routeDestination} XML ${domain}"/>
    `
  } else {
    // No valid route, play error
    routeActions = `
        <action application="answer"/>
        <action application="playback" data="ivr/ivr-call_cannot_be_completed_as_dialed.wav"/>
        <action application="hangup"/>
    `
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<document type="freeswitch/xml">
  <section name="dialplan" description="Inbound DID Routing">
    <context name="public">
      <extension name="inbound-${phoneNumber.id}">
        <condition field="destination_number" expression="^${escapeRegex(phoneNumber.number)}$|^${escapeRegex(phoneNumber.number.replace(/^\+/, ""))}$">
          <action application="log" data="INFO Inbound call to ${phoneNumber.number} (${phoneNumber.name || "unnamed"})"/>
          ${routeActions}
        </condition>
      </extension>
    </context>
  </section>
</document>`
}

function notFoundXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<document type="freeswitch/xml">
  <section name="dialplan" description="Not Found">
  </section>
</document>`
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

// Check if a number looks like an external number (not an internal extension)
function isExternalNumber(number: string): boolean {
  // External numbers typically start with 0 (UK national), + (international), or are longer than 5 digits
  if (!number) return false
  const cleaned = number.replace(/\D/g, "")
  
  // UK patterns: starts with 0, or +44, or longer than typical extension length
  if (number.startsWith("0") || number.startsWith("+") || number.startsWith("00")) {
    return true
  }
  
  // Consider numbers longer than 5 digits as potentially external
  if (cleaned.length > 5) {
    return true
  }
  
  return false
}

// Handle outbound calls from extensions
async function handleOutboundCall(
  destinationNumber: string,
  callerIdNumber: string,
  callerIdName: string,
  domain: string,
  userName: string
): Promise<NextResponse> {
  console.log(`Outbound call: ${userName}@${domain} -> ${destinationNumber}`)

  try {
    // Find the extension and its tenant
    const extension = await prisma.extension.findFirst({
      where: {
        extensionNumber: userName,
        tenant: { domain: domain },
      },
      include: {
        tenant: {
          include: {
            outboundProvider: true,
            failoverProvider: true,
            outboundRoutes: {
              where: { enabled: true },
              include: {
                provider: true,
                failoverProvider: true,
              },
              orderBy: { priority: "asc" },
            },
          },
        },
      },
    })

    if (!extension || !extension.tenant) {
      console.log(`Extension or tenant not found: ${userName}@${domain}`)
      return new NextResponse(outboundErrorXml("Extension not configured"), {
        headers: { "Content-Type": "text/xml" },
      })
    }

    const tenant = extension.tenant

    // Use extension's caller ID settings if available
    const effectiveCallerIdName = extension.callerIdName || callerIdName || userName
    const effectiveCallerIdNumber = extension.callerIdNumber || callerIdNumber || userName

    // Find matching outbound route by pattern
    let selectedProvider = null
    let failoverProvider = null

    for (const route of tenant.outboundRoutes) {
      try {
        const regex = new RegExp(route.pattern)
        if (regex.test(destinationNumber)) {
          console.log(`Matched route "${route.name}" (pattern: ${route.pattern})`)
          selectedProvider = route.provider
          failoverProvider = route.failoverProvider
          break
        }
      } catch (e) {
        console.error(`Invalid regex pattern in route ${route.name}: ${route.pattern}`)
      }
    }

    // Fall back to tenant's default provider if no route matched
    if (!selectedProvider && tenant.outboundProvider) {
      console.log(`Using tenant default provider: ${tenant.outboundProvider.name}`)
      selectedProvider = tenant.outboundProvider
      failoverProvider = tenant.failoverProvider
    }

    if (!selectedProvider) {
      console.log(`No outbound provider configured for tenant: ${tenant.name}`)
      return new NextResponse(outboundErrorXml("No outbound provider configured"), {
        headers: { "Content-Type": "text/xml" },
      })
    }

    // Build the outbound dialplan
    const xml = buildOutboundDialplanXml(
      destinationNumber,
      effectiveCallerIdName,
      effectiveCallerIdNumber,
      selectedProvider,
      failoverProvider
    )

    return new NextResponse(xml, {
      headers: { "Content-Type": "text/xml" },
    })
  } catch (error) {
    console.error("Outbound routing error:", error)
    return new NextResponse(outboundErrorXml("Routing error"), {
      headers: { "Content-Type": "text/xml" },
    })
  }
}

function buildOutboundDialplanXml(
  destinationNumber: string,
  callerIdName: string,
  callerIdNumber: string,
  provider: { name: string },
  failoverProvider: { name: string } | null
): string {
  // Build bridge string with failover
  let bridgeString = `sofia/gateway/${provider.name}/${destinationNumber}`
  
  if (failoverProvider) {
    // Add failover with pipe separator (try next on failure)
    bridgeString += `|sofia/gateway/${failoverProvider.name}/${destinationNumber}`
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<document type="freeswitch/xml">
  <section name="dialplan" description="Outbound Routing">
    <context name="default">
      <extension name="outbound-${Date.now()}">
        <condition field="destination_number" expression="^(.*)$">
          <action application="log" data="INFO Outbound call to ${destinationNumber} via ${provider.name}"/>
          <action application="set" data="effective_caller_id_name=${escapeXml(callerIdName)}"/>
          <action application="set" data="effective_caller_id_number=${callerIdNumber}"/>
          <action application="set" data="hangup_after_bridge=true"/>
          <action application="set" data="continue_on_fail=true"/>
          <action application="set" data="bypass_media=false"/>
          <action application="bridge" data="${bridgeString}"/>
        </condition>
      </extension>
    </context>
  </section>
</document>`
}

function outboundErrorXml(message: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<document type="freeswitch/xml">
  <section name="dialplan" description="Outbound Error">
    <context name="default">
      <extension name="outbound-error">
        <condition field="destination_number" expression="^(.*)$">
          <action application="log" data="WARNING Outbound call failed: ${escapeXml(message)}"/>
          <action application="answer"/>
          <action application="playback" data="ivr/ivr-call_cannot_be_completed_as_dialed.wav"/>
          <action application="hangup" data="NORMAL_TEMPORARY_FAILURE"/>
        </condition>
      </extension>
    </context>
  </section>
</document>`
}

// Check if a number is in the IVR extension range (9000-9999)
function isIvrExtension(number: string): boolean {
  if (!number) return false
  const num = parseInt(number)
  return num >= 9000 && num <= 9999
}

// Handle calls to IVR extensions
async function handleIvrCall(
  destinationNumber: string,
  callerIdNumber: string,
  callerIdName: string,
  domain: string
): Promise<NextResponse | null> {
  console.log(`IVR call: ${callerIdNumber} -> IVR ${destinationNumber}@${domain}`)

  try {
    // Find the IVR menu by extension
    const ivrMenu = await prisma.ivrMenu.findFirst({
      where: {
        extension: destinationNumber,
        tenant: { domain: domain },
        enabled: true,
      },
      include: {
        options: {
          where: { enabled: true },
          orderBy: { digit: "asc" },
        },
        tenant: true,
      },
    })

    if (!ivrMenu) {
      console.log(`IVR not found: ${destinationNumber}@${domain}`)
      return null // Fall through to regular routing
    }

    console.log(`Found IVR: ${ivrMenu.name} (${ivrMenu.extension})`)

    // Build IVR dialplan XML
    const xml = buildIvrDialplanXml(ivrMenu, callerIdNumber, callerIdName)

    return new NextResponse(xml, {
      headers: { "Content-Type": "text/xml" },
    })
  } catch (error) {
    console.error("IVR routing error:", error)
    return null
  }
}

// Build IVR dialplan XML
function buildIvrDialplanXml(
  ivr: {
    id: string
    name: string
    extension: string
    greetingFile: string | null
    greetingType: string
    timeout: number
    timeoutRetries: number
    timeoutAction: string
    timeoutDestType: string | null
    timeoutDestination: string | null
    invalidRetries: number
    invalidAction: string
    invalidDestType: string | null
    invalidDestination: string | null
    directDialEnabled: boolean
    options: {
      digit: string
      label: string | null
      destType: string
      destination: string | null
    }[]
    tenant: { domain: string }
  },
  callerIdNumber: string,
  callerIdName: string
): string {
  const domain = ivr.tenant.domain
  const greetingPath = ivr.greetingFile || "ivr/ivr-please_make_selection.wav"
  
  // Build condition for each DTMF option
  let dtmfConditions = ""
  
  for (const option of ivr.options) {
    const dest = buildDestinationAction(option.destType, option.destination, domain)
    dtmfConditions += `
        <condition field="\${ivr_digit}" expression="^${escapeRegex(option.digit)}$" break="on-true">
          <action application="log" data="INFO IVR ${ivr.name}: Pressed ${option.digit} (${option.label || "no label"})"/>
          ${dest}
        </condition>`
  }

  // Build timeout action
  const timeoutDest = ivr.timeoutAction === "route" && ivr.timeoutDestination
    ? buildDestinationAction(ivr.timeoutDestType || "extension", ivr.timeoutDestination, domain)
    : ivr.timeoutAction === "hangup"
    ? '<action application="hangup"/>'
    : "" // replay is handled by the loop

  // Build invalid action
  const invalidDest = ivr.invalidAction === "route" && ivr.invalidDestination
    ? buildDestinationAction(ivr.invalidDestType || "extension", ivr.invalidDestination, domain)
    : ivr.invalidAction === "hangup"
    ? '<action application="hangup"/>'
    : "" // replay is handled by the loop

  // Direct dial condition (if enabled)
  const directDialCondition = ivr.directDialEnabled
    ? `
        <!-- Direct dial to extension -->
        <condition field="\${ivr_digit}" expression="^(\\d{3,5})$" break="on-true">
          <action application="log" data="INFO IVR ${ivr.name}: Direct dial to $1"/>
          <action application="transfer" data="$1 XML ${domain}"/>
        </condition>`
    : ""

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<document type="freeswitch/xml">
  <section name="dialplan" description="IVR Menu">
    <context name="${domain}">
      <extension name="ivr-${ivr.id}">
        <condition field="destination_number" expression="^${escapeRegex(ivr.extension)}$">
          <action application="log" data="INFO IVR ${ivr.name} (${ivr.extension}) - Caller: ${callerIdNumber}"/>
          <action application="set" data="domain_name=${domain}"/>
          <action application="set" data="effective_caller_id_name=${escapeXml(callerIdName || callerIdNumber)}"/>
          <action application="set" data="effective_caller_id_number=${callerIdNumber}"/>
          <action application="answer"/>
          <action application="sleep" data="500"/>
          
          <!-- IVR Menu Loop -->
          <action application="set" data="ivr_max_retries=${ivr.timeoutRetries}"/>
          <action application="set" data="ivr_retries=0"/>
          
          <!-- Play greeting and collect digits -->
          <action application="play_and_get_digits" data="1 1 ${ivr.timeoutRetries} ${ivr.timeout * 1000} # ${greetingPath} ivr/ivr-that_was_an_invalid_entry.wav ivr_digit \\d|\\*|#"/>
          ${directDialCondition}
          ${dtmfConditions}
          
          <!-- Invalid/Timeout handling -->
          <condition field="\${ivr_digit}" expression="^$" break="on-true">
            <action application="log" data="INFO IVR ${ivr.name}: Timeout"/>
            ${timeoutDest || '<action application="playback" data="ivr/ivr-call_cannot_be_completed_as_dialed.wav"/><action application="hangup"/>'}
          </condition>
          
          <condition field="\${ivr_digit}" expression=".+">
            <action application="log" data="INFO IVR ${ivr.name}: Invalid key pressed: \${ivr_digit}"/>
            ${invalidDest || '<action application="playback" data="ivr/ivr-that_was_an_invalid_entry.wav"/><action application="hangup"/>'}
          </condition>
        </condition>
      </extension>
    </context>
    
    <!-- Also handle in default context for internal calls -->
    <context name="default">
      <extension name="ivr-${ivr.id}-default">
        <condition field="destination_number" expression="^${escapeRegex(ivr.extension)}$">
          <action application="transfer" data="${ivr.extension} XML ${domain}"/>
        </condition>
      </extension>
    </context>
  </section>
</document>`
}

// Build destination action based on type
function buildDestinationAction(
  destType: string,
  destination: string | null,
  domain: string
): string {
  if (!destination && destType !== "hangup") {
    return '<action application="hangup"/>'
  }

  switch (destType) {
    case "extension":
      return `<action application="transfer" data="${destination} XML ${domain}"/>`
    case "external":
      return `<action application="bridge" data="sofia/gateway/default/${destination}"/>`
    case "voicemail":
      return `<action application="answer"/><action application="voicemail" data="default ${domain} ${destination}"/>`
    case "ivr":
      return `<action application="transfer" data="${destination} XML ${domain}"/>`
    case "time_condition":
      // For time conditions, transfer to the original number routing which will evaluate the TC
      return `<action application="transfer" data="${destination} XML ${domain}"/>`
    case "hangup":
      return '<action application="playback" data="ivr/ivr-thank_you.wav"/><action application="hangup"/>'
    default:
      return '<action application="hangup"/>'
  }
}

// Check if a number is in the Call Group extension range (8000-8999)
function isCallGroupExtension(number: string): boolean {
  if (!number) return false
  const num = parseInt(number)
  return num >= 8000 && num <= 8999
}

// Handle calls to Call Group extensions
async function handleCallGroupCall(
  destinationNumber: string,
  callerIdNumber: string,
  callerIdName: string,
  domain: string
): Promise<NextResponse | null> {
  console.log(`Call Group call: ${callerIdNumber} -> Call Group ${destinationNumber}@${domain}`)

  try {
    // Find the call group by extension
    const callGroup = await prisma.callGroup.findFirst({
      where: {
        extension: destinationNumber,
        tenant: { domain: domain },
        enabled: true,
      },
      include: {
        members: {
          where: { enabled: true },
          orderBy: { priority: "asc" },
        },
        tenant: true,
      },
    })

    if (!callGroup) {
      console.log(`Call Group not found: ${destinationNumber}@${domain}`)
      return null // Fall through to regular routing
    }

    console.log(`Found Call Group: ${callGroup.name} (${callGroup.extension}) - ${callGroup.members.length} members`)

    if (callGroup.members.length === 0) {
      console.log(`Call Group ${callGroup.name} has no members`)
      return null
    }

    // Build Call Group dialplan XML
    const xml = buildCallGroupDialplanXml(callGroup, callerIdNumber, callerIdName)

    return new NextResponse(xml, {
      headers: { "Content-Type": "text/xml" },
    })
  } catch (error) {
    console.error("Call Group routing error:", error)
    return null
  }
}

// Build Call Group dialplan XML
function buildCallGroupDialplanXml(
  cg: {
    id: string
    name: string
    extension: string
    strategy: string
    callerIdPrefix: string | null
    ringTimeout: number
    greetingFile: string | null
    holdMusicFile: string | null
    ringMusicFile: string | null
    queueEnabled: boolean
    maxQueueSize: number
    maxWaitTime: number
    queueAnnouncePosition: boolean
    queueAnnounceWaitTime: boolean
    queueAnnounceInterval: number
    queueAnnouncementFile: string | null
    queueMusicFile: string | null
    exitAction: string
    exitDestType: string | null
    exitDestination: string | null
    exitKey: string | null
    noAnswerAction: string
    noAnswerDestType: string | null
    noAnswerDestination: string | null
    members: {
      memberType: string
      destination: string
      timeout: number
      delay: number
      priority: number
    }[]
    tenant: { domain: string }
  },
  callerIdNumber: string,
  callerIdName: string
): string {
  const domain = cg.tenant.domain
  
  // Apply caller ID prefix if configured
  let effectiveCallerName = callerIdName || callerIdNumber
  if (cg.callerIdPrefix) {
    effectiveCallerName = `${cg.callerIdPrefix}${effectiveCallerName}`
  }

  // Build bridge string based on strategy
  const bridgeString = buildCallGroupBridgeString(cg.members, cg.strategy, cg.ringTimeout, domain)
  
  // Greeting playback
  const greetingAction = cg.greetingFile
    ? `<action application="playback" data="${cg.greetingFile}"/>`
    : ""

  // Ring music (music on ring)
  const ringMusicAction = cg.ringMusicFile
    ? `<action application="set" data="ringback=${cg.ringMusicFile}"/>`
    : `<action application="set" data="ringback=\${us-ring}"/>`

  // Build no-answer action
  let noAnswerActions = ""
  if (cg.noAnswerAction === "queue" && cg.queueEnabled) {
    // Put in queue
    const queueMusic = cg.queueMusicFile || "$${hold_music}"
    const queueAnnouncement = cg.queueAnnouncementFile || ""
    noAnswerActions = `
          <action application="log" data="INFO Call Group ${cg.name}: No answer, entering queue"/>
          <action application="set" data="fifo_music=${queueMusic}"/>
          <action application="set" data="fifo_orbit_exten=${cg.extension}"/>
          <action application="set" data="fifo_orbit_timeout=${cg.maxWaitTime}"/>
          <action application="fifo" data="${cg.id}@${domain} in"/>`
  } else if (cg.noAnswerAction === "voicemail" && cg.noAnswerDestination) {
    noAnswerActions = `
          <action application="log" data="INFO Call Group ${cg.name}: No answer, routing to voicemail"/>
          <action application="answer"/>
          <action application="voicemail" data="default ${domain} ${cg.noAnswerDestination}"/>`
  } else if (cg.noAnswerAction === "extension" && cg.noAnswerDestination) {
    noAnswerActions = `
          <action application="log" data="INFO Call Group ${cg.name}: No answer, routing to extension"/>
          <action application="transfer" data="${cg.noAnswerDestination} XML ${domain}"/>`
  } else if (cg.noAnswerAction === "external" && cg.noAnswerDestination) {
    noAnswerActions = `
          <action application="log" data="INFO Call Group ${cg.name}: No answer, routing externally"/>
          <action application="bridge" data="sofia/gateway/default/${cg.noAnswerDestination}"/>`
  } else if (cg.noAnswerAction === "ivr" && cg.noAnswerDestination) {
    noAnswerActions = `
          <action application="log" data="INFO Call Group ${cg.name}: No answer, routing to IVR"/>
          <action application="transfer" data="${cg.noAnswerDestination} XML ${domain}"/>`
  } else {
    // Hangup
    noAnswerActions = `
          <action application="log" data="INFO Call Group ${cg.name}: No answer, hanging up"/>
          <action application="playback" data="ivr/ivr-call_cannot_be_completed_as_dialed.wav"/>
          <action application="hangup"/>`
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<document type="freeswitch/xml">
  <section name="dialplan" description="Call Group">
    <context name="${domain}">
      <extension name="call-group-${cg.id}">
        <condition field="destination_number" expression="^${escapeRegex(cg.extension)}$">
          <action application="log" data="INFO Call Group ${cg.name} (${cg.extension}) - Strategy: ${cg.strategy} - Caller: ${callerIdNumber}"/>
          <action application="set" data="domain_name=${domain}"/>
          <action application="set" data="effective_caller_id_name=${escapeXml(effectiveCallerName)}"/>
          <action application="set" data="effective_caller_id_number=${callerIdNumber}"/>
          <action application="set" data="call_timeout=${cg.ringTimeout}"/>
          <action application="set" data="hangup_after_bridge=true"/>
          <action application="set" data="continue_on_fail=true"/>
          ${ringMusicAction}
          ${greetingAction}
          <action application="bridge" data="${bridgeString}"/>
          ${noAnswerActions}
        </condition>
      </extension>
    </context>
    
    <!-- Also handle in default context for internal calls -->
    <context name="default">
      <extension name="call-group-${cg.id}-default">
        <condition field="destination_number" expression="^${escapeRegex(cg.extension)}$">
          <action application="transfer" data="${cg.extension} XML ${domain}"/>
        </condition>
      </extension>
    </context>
  </section>
</document>`
}

// Build bridge string based on ring strategy
function buildCallGroupBridgeString(
  members: {
    memberType: string
    destination: string
    timeout: number
    delay: number
    priority: number
  }[],
  strategy: string,
  groupTimeout: number,
  domain: string
): string {
  // Filter and map members to dial strings
  const dialStrings = members.map((m) => {
    if (m.memberType === "extension") {
      return `[leg_timeout=${m.timeout},leg_delay_start=${m.delay}]user/${m.destination}@${domain}`
    } else {
      return `[leg_timeout=${m.timeout},leg_delay_start=${m.delay}]sofia/gateway/default/${m.destination}`
    }
  })

  switch (strategy) {
    case "simultaneous":
      // Ring all at once - comma separated
      return dialStrings.join(",")

    case "sequential":
      // Ring one by one - pipe separated
      return dialStrings.join("|")

    case "random":
      // Shuffle members and ring one by one
      const shuffled = [...dialStrings].sort(() => Math.random() - 0.5)
      return shuffled.join("|")

    case "round_robin":
      // Round robin - for now, implemented as sequential
      // A more advanced implementation would track last answered member
      return dialStrings.join("|")

    default:
      return dialStrings.join(",")
  }
}

// Also support GET for testing
export async function GET() {
  return NextResponse.json({
    status: "ok",
    message: "FreeSWITCH dialplan endpoint ready (inbound + outbound + IVR + Call Groups)",
  })
}
