import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || "sk_7c85f47b66166bb26cc4de38728660c6d995219e2bd71135"

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const response = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
      },
    })

    if (!response.ok) {
      throw new Error(`ElevenLabs API error: ${response.status}`)
    }

    const data = await response.json()

    // Format voices for easy selection
    const voices = data.voices.map((voice: any) => ({
      id: voice.voice_id,
      name: voice.name,
      category: voice.category,
      labels: voice.labels,
      preview_url: voice.preview_url,
      description: voice.description,
    }))

    return NextResponse.json({ voices })
  } catch (error) {
    console.error("Error fetching ElevenLabs voices:", error)
    return NextResponse.json({ error: "Failed to fetch voices" }, { status: 500 })
  }
}

