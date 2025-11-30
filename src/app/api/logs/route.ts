import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const type = searchParams.get("type") || "freeswitch"
  const lines = parseInt(searchParams.get("lines") || "100")
  const filter = searchParams.get("filter") || ""

  try {
    let logs = ""
    
    if (type === "freeswitch") {
      const logFile = "/usr/local/freeswitch/var/log/freeswitch/freeswitch.log"
      let cmd = `sudo tail -${Math.min(lines, 1000)} ${logFile}`
      
      if (filter) {
        cmd += ` | grep -i "${filter.replace(/"/g, '\\"')}"`
      }
      
      const { stdout } = await execAsync(cmd)
      logs = stdout
    } else if (type === "registrations") {
      // Get live registration info from FreeSWITCH
      const { stdout } = await execAsync(`fs_cli -x "sofia status profile internal reg" 2>/dev/null || echo "No registrations"`)
      logs = stdout
    } else if (type === "sofia") {
      // Get Sofia SIP stack status
      const { stdout } = await execAsync(`fs_cli -x "sofia status" 2>/dev/null || echo "Sofia not running"`)
      logs = stdout
    } else if (type === "siptrace") {
      // Get SIP trace from FreeSWITCH (last N messages)
      // First ensure siptrace is on
      await execAsync(`fs_cli -x "sofia global siptrace on" 2>/dev/null || true`)
      // Get recent sofia trace from the log file
      const { stdout } = await execAsync(`sudo tail -${Math.min(lines, 2000)} /usr/local/freeswitch/var/log/freeswitch/freeswitch.log | grep -E "recv|send|SIP/2|REGISTER|INVITE|ACK|BYE|CANCEL|OPTIONS|100 |180 |183 |200 |401 |403 |404 |407 |408 |486 |487 |488 |500 |503 |603 " | tail -${Math.min(lines, 500)}`)
      logs = stdout || "No SIP messages captured yet. Try registering a phone."
    } else if (type === "authfail") {
      // Get authentication failures specifically
      const { stdout } = await execAsync(`sudo tail -2000 /usr/local/freeswitch/var/log/freeswitch/freeswitch.log | grep -iE "auth|digest|challenge|401|403|fail|reject|denied|wrong|password" | tail -100`)
      logs = stdout || "No authentication failures found in recent logs."
    } else if (type === "realtime") {
      // Capture last few seconds of SIP traffic
      try {
        const { stdout } = await execAsync(`timeout 1 sudo tcpdump -i any -c 50 -nn port 5060 -A 2>/dev/null | head -200 || echo "No SIP traffic captured"`, { timeout: 3000 })
        logs = stdout
      } catch {
        logs = "No recent SIP traffic detected on port 5060"
      }
    }

    return NextResponse.json({ logs, type })
  } catch (error) {
    console.error("Log fetch error:", error)
    return NextResponse.json({ 
      logs: `Error fetching logs: ${error instanceof Error ? error.message : 'Unknown error'}`,
      type 
    })
  }
}

// POST endpoint to run FS CLI commands
export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await req.json()
  const { command } = body

  // Whitelist of allowed commands for safety
  const allowedCommands = [
    "sofia status",
    "sofia status profile internal",
    "sofia status profile internal reg",
    "sofia loglevel all 9",
    "sofia loglevel all 0",
    "sofia global siptrace on",
    "sofia global siptrace off",
    "sofia profile internal siptrace on",
    "sofia profile internal siptrace off",
    "console loglevel debug",
    "console loglevel info",
    "console loglevel warning",
    "show registrations",
    "show channels",
    "show calls",
    "status",
    "version",
    "reloadxml",
  ]

  if (!allowedCommands.some(cmd => command.startsWith(cmd))) {
    return NextResponse.json({ error: "Command not allowed" }, { status: 403 })
  }

  try {
    const { stdout, stderr } = await execAsync(`fs_cli -x "${command}" 2>&1`)
    return NextResponse.json({ output: stdout || stderr || "Command executed" })
  } catch (error) {
    return NextResponse.json({ 
      output: `Error: ${error instanceof Error ? error.message : 'Unknown error'}` 
    })
  }
}
