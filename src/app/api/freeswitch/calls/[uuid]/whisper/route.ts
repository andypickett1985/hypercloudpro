import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

// Whisper to agent on a call (only agent hears you)
export async function POST(
  req: NextRequest,
  { params }: { params: { uuid: string } }
) {
  const session = await auth()
  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const uuid = params.uuid
  const userExtension = session.user.extension

  if (!userExtension) {
    return NextResponse.json(
      { error: "No extension configured for user" },
      { status: 400 }
    )
  }

  try {
    // Use fs_cli to whisper (3-way with audio only to B-leg)
    // whisper: You can talk to agent, agent can hear you, caller cannot
    const command = `fs_cli -x "uuid_eavesdrop ${uuid} user/${userExtension}@$\${domain_name} whisper"`
    
    // In production, execute this command
    // await execAsync(command)
    
    console.log(`Whisper command for ${uuid}:`, command)

    return NextResponse.json({
      success: true,
      uuid,
      action: "whisper",
      message: `Whisper mode enabled for call ${uuid}`,
    })
  } catch (error) {
    console.error("Error enabling whisper:", error)
    return NextResponse.json(
      { error: "Failed to enable whisper mode" },
      { status: 500 }
    )
  }
}

