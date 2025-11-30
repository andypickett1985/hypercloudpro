import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

// Listen to a call (silent monitoring)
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
    // Use fs_cli to eavesdrop on the call
    // eavesdrop: Listen only (caller can't hear you)
    const command = `fs_cli -x "uuid_eavesdrop ${uuid} user/${userExtension}@$\${domain_name} dtmf"`
    
    // In production, execute this command
    // await execAsync(command)
    
    console.log(`Listen command for ${uuid}:`, command)

    return NextResponse.json({
      success: true,
      uuid,
      action: "listen",
      message: `Now listening to call ${uuid}`,
    })
  } catch (error) {
    console.error("Error listening to call:", error)
    return NextResponse.json(
      { error: "Failed to listen to call" },
      { status: 500 }
    )
  }
}

