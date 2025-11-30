import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// Settings are stored in a special "system" tenant or as environment variables
// For now, we'll read from env and provide status

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    // Check API key status (mask the keys)
    const elevenLabsKey = process.env.ELEVENLABS_API_KEY || ""
    const assemblyAiKey = process.env.ASSEMBLYAI_API_KEY || ""

    return NextResponse.json({
      elevenlabs: {
        configured: !!elevenLabsKey,
        keyPreview: elevenLabsKey ? `${elevenLabsKey.substring(0, 8)}...${elevenLabsKey.slice(-4)}` : null,
      },
      assemblyai: {
        configured: !!assemblyAiKey,
        keyPreview: assemblyAiKey ? `${assemblyAiKey.substring(0, 8)}...${assemblyAiKey.slice(-4)}` : null,
      },
      freeswitch: {
        soundsPath: "/usr/local/freeswitch/share/freeswitch/sounds",
        recordingsPath: "/var/recordings",
      },
    })
  } catch (error) {
    console.error("Error fetching settings:", error)
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 })
  }
}

// For updating settings, we'd typically update a database record
// For now, settings are managed via environment variables
export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    
    // Note: In production, you'd want to store these in a database
    // and update the env vars or use a config service
    // For now, return info about how to update
    
    return NextResponse.json({
      message: "API keys are managed via environment variables. To update, modify /var/www/pbx-portal/.env and restart the service.",
      instructions: [
        "SSH to the server",
        "Edit /var/www/pbx-portal/.env",
        "Update ELEVENLABS_API_KEY or ASSEMBLYAI_API_KEY",
        "Run: sudo systemctl restart pbx-portal",
      ],
    })
  } catch (error) {
    console.error("Error updating settings:", error)
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 })
  }
}

