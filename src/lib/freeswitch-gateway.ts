import { exec } from "child_process"
import { promisify } from "util"
import { writeFile, unlink, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"

const execAsync = promisify(exec)

// FreeSWITCH gateway directory
const GATEWAY_DIR = "/usr/local/freeswitch/etc/freeswitch/sip_profiles/external"

interface SipProviderConfig {
  name: string
  registerEnabled: boolean
  proxy: string
  port: number
  transport: string
  username: string | null
  password: string | null
  realm: string | null
  fromUser: string | null
  fromDomain: string | null
  expireSeconds: number
  retrySeconds: number
  pingSeconds: number | null
  callerIdInFrom: boolean
  cidType: string
  context: string
  channels: number
}

/**
 * Generate FreeSWITCH gateway XML configuration from provider settings
 */
export function generateGatewayXml(provider: SipProviderConfig): string {
  const params: string[] = []

  // Proxy/realm settings
  params.push(`    <param name="proxy" value="${escapeXml(provider.proxy)}"/>`)
  
  if (provider.realm) {
    params.push(`    <param name="realm" value="${escapeXml(provider.realm)}"/>`)
  } else {
    params.push(`    <param name="realm" value="${escapeXml(provider.proxy)}"/>`)
  }

  // Registration settings
  params.push(`    <param name="register" value="${provider.registerEnabled ? 'true' : 'false'}"/>`)

  // Authentication (for registered trunks)
  if (provider.registerEnabled && provider.username) {
    params.push(`    <param name="username" value="${escapeXml(provider.username)}"/>`)
    if (provider.password) {
      params.push(`    <param name="password" value="${escapeXml(provider.password)}"/>`)
    }
  }

  // From header settings
  if (provider.fromUser) {
    params.push(`    <param name="from-user" value="${escapeXml(provider.fromUser)}"/>`)
  }
  if (provider.fromDomain) {
    params.push(`    <param name="from-domain" value="${escapeXml(provider.fromDomain)}"/>`)
  }

  // Transport
  if (provider.transport !== "udp") {
    params.push(`    <param name="register-transport" value="${escapeXml(provider.transport)}"/>`)
  }

  // Registration timing
  if (provider.registerEnabled) {
    params.push(`    <param name="expire-seconds" value="${provider.expireSeconds}"/>`)
    params.push(`    <param name="retry-seconds" value="${provider.retrySeconds}"/>`)
  }

  // Ping/keepalive
  if (provider.pingSeconds && provider.pingSeconds > 0) {
    params.push(`    <param name="ping" value="${provider.pingSeconds}"/>`)
  }

  // Caller ID settings
  params.push(`    <param name="caller-id-in-from" value="${provider.callerIdInFrom ? 'true' : 'false'}"/>`)
  if (provider.cidType && provider.cidType !== "none") {
    params.push(`    <param name="cid-type" value="${escapeXml(provider.cidType)}"/>`)
  }

  // Context for inbound calls
  params.push(`    <param name="context" value="${escapeXml(provider.context)}"/>`)

  // Extension for inbound routing (use gateway name)
  params.push(`    <param name="extension" value="${escapeXml(provider.name)}"/>`)

  // Generate the gateway XML
  return `<include>
  <gateway name="${escapeXml(provider.name)}">
${params.join('\n')}
  </gateway>
</include>
`
}

/**
 * Write gateway XML file to FreeSWITCH directory
 */
export async function writeGatewayFile(name: string, xml: string): Promise<void> {
  // Ensure directory exists
  if (!existsSync(GATEWAY_DIR)) {
    await mkdir(GATEWAY_DIR, { recursive: true })
  }

  const filename = sanitizeFilename(name) + ".xml"
  const filepath = path.join(GATEWAY_DIR, filename)

  await writeFile(filepath, xml, "utf-8")
  console.log(`Gateway file written: ${filepath}`)
}

/**
 * Delete gateway XML file from FreeSWITCH directory
 */
export async function deleteGatewayFile(name: string): Promise<void> {
  const filename = sanitizeFilename(name) + ".xml"
  const filepath = path.join(GATEWAY_DIR, filename)

  try {
    await unlink(filepath)
    console.log(`Gateway file deleted: ${filepath}`)
  } catch (error: unknown) {
    // Ignore if file doesn't exist
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error
    }
  }
}

/**
 * Reload gateways in FreeSWITCH using fs_cli
 */
export async function reloadGateways(): Promise<void> {
  try {
    // Rescan the external profile to pick up gateway changes
    await execAsync("/usr/local/freeswitch/bin/fs_cli -x 'sofia profile external rescan'")
    console.log("FreeSWITCH gateways reloaded")
  } catch (error) {
    console.error("Failed to reload gateways:", error)
    throw error
  }
}

/**
 * Get gateway status from FreeSWITCH
 */
export async function getGatewayStatus(name: string): Promise<{
  status: "UP" | "DOWN" | "TRYING" | "UNKNOWN"
  state: string
  callsIn: number
  callsOut: number
}> {
  try {
    const { stdout } = await execAsync(
      `/usr/local/freeswitch/bin/fs_cli -x 'sofia status gateway ${name}'`
    )

    // Parse the output
    let status: "UP" | "DOWN" | "TRYING" | "UNKNOWN" = "UNKNOWN"
    let state = "unknown"
    let callsIn = 0
    let callsOut = 0

    const lines = stdout.split("\n")
    for (const line of lines) {
      if (line.includes("State")) {
        const match = line.match(/State\s+(\w+)/)
        if (match) {
          state = match[1]
          if (state === "REGED" || state === "NOREG") {
            status = "UP"
          } else if (state === "FAIL_WAIT" || state === "UNREGED") {
            status = "DOWN"
          } else if (state === "TRYING") {
            status = "TRYING"
          }
        }
      }
      if (line.includes("CallsIN")) {
        const match = line.match(/CallsIN\s+(\d+)/)
        if (match) callsIn = parseInt(match[1], 10)
      }
      if (line.includes("CallsOUT")) {
        const match = line.match(/CallsOUT\s+(\d+)/)
        if (match) callsOut = parseInt(match[1], 10)
      }
    }

    return { status, state, callsIn, callsOut }
  } catch (error) {
    console.error(`Failed to get gateway status for ${name}:`, error)
    return { status: "UNKNOWN", state: "error", callsIn: 0, callsOut: 0 }
  }
}

/**
 * Get all gateway statuses from FreeSWITCH
 */
export async function getAllGatewayStatuses(): Promise<
  Map<string, { status: "UP" | "DOWN" | "TRYING" | "UNKNOWN"; state: string }>
> {
  const statuses = new Map<
    string,
    { status: "UP" | "DOWN" | "TRYING" | "UNKNOWN"; state: string }
  >()

  try {
    const { stdout } = await execAsync(
      `/usr/local/freeswitch/bin/fs_cli -x 'sofia status'`
    )

    // Parse gateway lines
    const lines = stdout.split("\n")
    for (const line of lines) {
      // Gateway lines look like: "gateway_name    sip:server.com    REGED"
      const match = line.match(/^(\S+)\s+sip:\S+\s+(\w+)/)
      if (match) {
        const name = match[1]
        const state = match[2]
        let status: "UP" | "DOWN" | "TRYING" | "UNKNOWN" = "UNKNOWN"

        if (state === "REGED" || state === "NOREG") {
          status = "UP"
        } else if (state === "FAIL_WAIT" || state === "UNREGED") {
          status = "DOWN"
        } else if (state === "TRYING") {
          status = "TRYING"
        }

        statuses.set(name, { status, state })
      }
    }
  } catch (error) {
    console.error("Failed to get gateway statuses:", error)
  }

  return statuses
}

/**
 * Escape special XML characters
 */
function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

/**
 * Sanitize filename to be safe for filesystem
 */
function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_")
}


