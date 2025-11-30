import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

// Barge into a call (3-way conference)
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
    // Use fs_cli to barge (3-way with full audio)
    // barge: All parties can hear each other
    const command = `fs_cli -x "uuid_eavesdrop ${uuid} user/${userExtension}@$\${domain_name} barge"`
    
    // In production, execute this command
    // await execAsync(command)
    
    console.log(`Barge command for ${uuid}:`, command)

    return NextResponse.json({
      success: true,
      uuid,
      action: "barge",
      message: `Barged into call ${uuid}`,
    })
  } catch (error) {
    console.error("Error barging into call:", error)
    return NextResponse.json(
      { error: "Failed to barge into call" },
      { status: 500 }
    )
  }
}

