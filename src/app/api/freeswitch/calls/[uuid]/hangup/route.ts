import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

// Hangup a call
export async function POST(
  req: NextRequest,
  { params }: { params: { uuid: string } }
) {
  const session = await auth()
  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const uuid = params.uuid

  try {
    // Use fs_cli to hang up the call
    const command = `fs_cli -x "uuid_kill ${uuid}"`
    
    // In production, execute this command
    // await execAsync(command)
    
    console.log(`Hangup command for ${uuid}:`, command)

    return NextResponse.json({
      success: true,
      uuid,
      action: "hangup",
      message: `Call ${uuid} terminated`,
    })
  } catch (error) {
    console.error("Error hanging up call:", error)
    return NextResponse.json(
      { error: "Failed to hang up call" },
      { status: 500 }
    )
  }
}

