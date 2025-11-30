import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

// This endpoint is called by FreeSWITCH mod_xml_curl for directory lookups
// It returns XML with user credentials for SIP registration

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    
    // FreeSWITCH sends these parameters
    const purpose = formData.get("purpose") as string
    const user = formData.get("user") as string
    const domain = formData.get("domain") as string
    const action = formData.get("action") as string
    const sipAuthUsername = formData.get("sip_auth_username") as string

    // Use sip_auth_username or user
    const username = sipAuthUsername || user

    console.log("FreeSWITCH directory request:", {
      purpose,
      user: username,
      domain,
      action,
    })

    // For user directory lookups
    if (purpose === "gateways" || !username) {
      return new NextResponse(notFoundXml(), {
        headers: { "Content-Type": "text/xml" },
      })
    }

    // Parse extension format: extension@domain or just extension
    // Domain format is expected to be tenant domain
    let extensionNumber = username
    let tenantDomain = domain || "default"

    // Handle formats like "1001" or "1001@tenant-domain"
    if (username.includes("@")) {
      const parts = username.split("@")
      extensionNumber = parts[0]
      tenantDomain = parts[1]
    }

    // Find the tenant by domain
    const tenant = await prisma.tenant.findUnique({
      where: { domain: tenantDomain },
    })

    if (!tenant || !tenant.enabled) {
      console.log("Tenant not found or disabled:", tenantDomain)
      return new NextResponse(notFoundXml(), {
        headers: { "Content-Type": "text/xml" },
      })
    }

    // Find the extension
    const extension = await prisma.extension.findUnique({
      where: {
        tenantId_extensionNumber: {
          tenantId: tenant.id,
          extensionNumber,
        },
      },
    })

    if (!extension || !extension.enabled) {
      console.log("Extension not found or disabled:", extensionNumber)
      return new NextResponse(notFoundXml(), {
        headers: { "Content-Type": "text/xml" },
      })
    }

    // Return the directory XML with user credentials
    const xml = userDirectoryXml({
      user: extensionNumber,
      domain: tenantDomain,
      password: extension.password,
      callerIdName: extension.callerIdName || extensionNumber,
      callerIdNumber: extension.callerIdNumber || extensionNumber,
      tenantId: tenant.id,
      voicemailEnabled: extension.voicemailEnabled,
      voicemailPin: extension.voicemailPin,
      voicemailEmail: extension.voicemailEmail,
      voicemailAttach: extension.voicemailAttach,
      voicemailDelete: extension.voicemailDelete,
      recordingEnabled: extension.recordingEnabled,
      recordingMaskingAllowed: extension.recordingMaskingAllowed,
      // Call forwarding settings
      dndEnabled: extension.dndEnabled,
      forwardBusyEnabled: extension.forwardBusyEnabled,
      forwardBusyNumber: extension.forwardBusyNumber,
      forwardNoAnswerEnabled: extension.forwardNoAnswerEnabled,
      forwardNoAnswerNumber: extension.forwardNoAnswerNumber,
      forwardNoAnswerTimeout: extension.forwardNoAnswerTimeout,
      forwardNotRegisteredEnabled: extension.forwardNotRegisteredEnabled,
      forwardNotRegisteredNumber: extension.forwardNotRegisteredNumber,
      forwardCallerIdMode: extension.forwardCallerIdMode,
    })

    console.log("Returning user directory for:", extensionNumber, "@", tenantDomain)

    return new NextResponse(xml, {
      headers: { "Content-Type": "text/xml" },
    })
  } catch (error) {
    console.error("FreeSWITCH directory error:", error)
    return new NextResponse(notFoundXml(), {
      headers: { "Content-Type": "text/xml" },
    })
  }
}

function notFoundXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<document type="freeswitch/xml">
  <section name="result">
    <result status="not found" />
  </section>
</document>`
}

function userDirectoryXml(params: {
  user: string
  domain: string
  password: string
  callerIdName: string
  callerIdNumber: string
  tenantId: string
  voicemailEnabled: boolean
  voicemailPin: string | null
  voicemailEmail: string | null
  voicemailAttach: boolean
  voicemailDelete: boolean
  recordingEnabled: boolean
  recordingMaskingAllowed: boolean
  // Call forwarding settings
  dndEnabled: boolean
  forwardBusyEnabled: boolean
  forwardBusyNumber: string | null
  forwardNoAnswerEnabled: boolean
  forwardNoAnswerNumber: string | null
  forwardNoAnswerTimeout: number
  forwardNotRegisteredEnabled: boolean
  forwardNotRegisteredNumber: string | null
  forwardCallerIdMode: string
}): string {
  const { 
    user, 
    domain, 
    password, 
    callerIdName, 
    callerIdNumber, 
    tenantId,
    voicemailEnabled,
    voicemailPin,
    voicemailEmail,
    voicemailAttach,
    voicemailDelete,
    recordingEnabled,
    recordingMaskingAllowed,
    dndEnabled,
    forwardBusyEnabled,
    forwardBusyNumber,
    forwardNoAnswerEnabled,
    forwardNoAnswerNumber,
    forwardNoAnswerTimeout,
    forwardNotRegisteredEnabled,
    forwardNotRegisteredNumber,
    forwardCallerIdMode,
  } = params

  // Build voicemail params
  const vmParams = voicemailEnabled ? `
                <param name="vm-enabled" value="true"/>
                <param name="vm-password" value="${voicemailPin || password}"/>
                ${voicemailEmail ? `<param name="vm-email-all-messages" value="true"/>
                <param name="vm-mailto" value="${voicemailEmail}"/>
                <param name="vm-attach-file" value="${voicemailAttach}"/>
                <param name="vm-delete-file" value="${voicemailDelete}"/>` : ''}` : `
                <param name="vm-enabled" value="false"/>`

  // Build call forwarding variables
  const forwardVars = `
                <variable name="dnd" value="${dndEnabled}"/>
                <variable name="forward_busy_enabled" value="${forwardBusyEnabled}"/>
                ${forwardBusyNumber ? `<variable name="forward_busy_destination" value="${forwardBusyNumber}"/>` : ''}
                <variable name="forward_no_answer_enabled" value="${forwardNoAnswerEnabled}"/>
                ${forwardNoAnswerNumber ? `<variable name="forward_no_answer_destination" value="${forwardNoAnswerNumber}"/>` : ''}
                <variable name="forward_no_answer_timeout" value="${forwardNoAnswerTimeout}"/>
                <variable name="forward_user_not_registered_enabled" value="${forwardNotRegisteredEnabled}"/>
                ${forwardNotRegisteredNumber ? `<variable name="forward_user_not_registered_destination" value="${forwardNotRegisteredNumber}"/>` : ''}
                <variable name="forward_caller_id_mode" value="${forwardCallerIdMode}"/>`

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<document type="freeswitch/xml">
  <section name="directory">
    <domain name="${domain}">
      <params>
        <param name="dial-string" value="{^^:sip_invite_domain=\${dialed_domain}:presence_id=\${dialed_user}@\${dialed_domain}}$\{sofia_contact(*/${user}@${domain})},\${verto_contact(${user}@${domain})}"/>
      </params>
      <groups>
        <group name="default">
          <users>
            <user id="${user}">
              <params>
                <param name="password" value="${password}"/>${vmParams}
              </params>
              <variables>
                <variable name="toll_allow" value="domestic,international,local"/>
                <variable name="accountcode" value="${user}"/>
                <variable name="user_context" value="default"/>
                <variable name="effective_caller_id_name" value="${callerIdName}"/>
                <variable name="effective_caller_id_number" value="${callerIdNumber}"/>
                <variable name="outbound_caller_id_name" value="${callerIdName}"/>
                <variable name="outbound_caller_id_number" value="${callerIdNumber}"/>
                <variable name="callgroup" value="default"/>
                <variable name="tenant_id" value="${tenantId}"/>
                <variable name="domain" value="${domain}"/>
                <variable name="voicemail_enabled" value="${voicemailEnabled}"/>
                <variable name="recording_enabled" value="${recordingEnabled}"/>
                <variable name="recording_masking_allowed" value="${recordingMaskingAllowed}"/>${forwardVars}
              </variables>
            </user>
          </users>
        </group>
      </groups>
    </domain>
  </section>
</document>`
}
