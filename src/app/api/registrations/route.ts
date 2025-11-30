import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export interface Registration {
  extension: string
  domain: string
  contact: string
  agent: string
  status: string
  ip: string
  port: string
  expires: string
  pingStatus: string
  pingTime: string
}

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    // Get registrations from FreeSWITCH
    const { stdout } = await execAsync(`fs_cli -x "sofia status profile internal reg" 2>/dev/null`)
    
    const registrations: Registration[] = []
    
    // Parse the output
    const lines = stdout.split('\n')
    let currentReg: Partial<Registration> = {}
    
    for (const line of lines) {
      const trimmed = line.trim()
      
      if (trimmed.startsWith('Call-ID:')) {
        // Start of a new registration entry
        if (currentReg.extension) {
          registrations.push(currentReg as Registration)
        }
        currentReg = {}
      } else if (trimmed.startsWith('User:')) {
        const match = trimmed.match(/User:\s+(\d+)@(.+)/)
        if (match) {
          currentReg.extension = match[1]
          currentReg.domain = match[2]
        }
      } else if (trimmed.startsWith('Contact:')) {
        currentReg.contact = trimmed.replace('Contact:', '').trim()
      } else if (trimmed.startsWith('Agent:')) {
        currentReg.agent = trimmed.replace('Agent:', '').trim()
      } else if (trimmed.startsWith('Status:')) {
        currentReg.status = trimmed.replace('Status:', '').trim()
      } else if (trimmed.startsWith('IP:')) {
        currentReg.ip = trimmed.replace('IP:', '').trim()
      } else if (trimmed.startsWith('Port:')) {
        currentReg.port = trimmed.replace('Port:', '').trim()
      } else if (trimmed.startsWith('Ping-Status:')) {
        currentReg.pingStatus = trimmed.replace('Ping-Status:', '').trim()
      } else if (trimmed.startsWith('Ping-Time:')) {
        currentReg.pingTime = trimmed.replace('Ping-Time:', '').trim()
      } else if (trimmed.match(/EXP\(([^)]+)\)/)) {
        const match = trimmed.match(/EXP\(([^)]+)\)/)
        if (match) {
          currentReg.expires = match[1]
        }
      }
    }
    
    // Don't forget the last one
    if (currentReg.extension) {
      registrations.push(currentReg as Registration)
    }

    // Group by extension for multiple registrations
    const grouped: Record<string, Registration[]> = {}
    for (const reg of registrations) {
      if (!grouped[reg.extension]) {
        grouped[reg.extension] = []
      }
      grouped[reg.extension].push(reg)
    }

    return NextResponse.json({ registrations: grouped })
  } catch (error) {
    console.error("Failed to fetch registrations:", error)
    return NextResponse.json({ registrations: {} })
  }
}

