import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { writeFile, mkdir } from "fs/promises"
import { join, dirname } from "path"
import { existsSync } from "fs"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || "sk_7c85f47b66166bb26cc4de38728660c6d995219e2bd71135"
const SOUNDS_BASE = "/usr/local/freeswitch/share/freeswitch/sounds"
const CUSTOM_SOUNDS = join(SOUNDS_BASE, "custom")

export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    const { text, voiceId, filename, category, model, stability, similarity } = body

    if (!text || !voiceId || !filename) {
      return NextResponse.json(
        { error: "Missing required fields: text, voiceId, filename" },
        { status: 400 }
      )
    }

    // Generate speech using ElevenLabs API
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: model || "eleven_monolingual_v1",
        voice_settings: {
          stability: stability ?? 0.5,
          similarity_boost: similarity ?? 0.75,
        },
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("ElevenLabs TTS error:", errorText)
      throw new Error(`ElevenLabs API error: ${response.status}`)
    }

    // Get audio data
    const audioBuffer = Buffer.from(await response.arrayBuffer())

    // Determine save path
    const targetDir = category ? join(CUSTOM_SOUNDS, category) : CUSTOM_SOUNDS
    if (!existsSync(targetDir)) {
      await mkdir(targetDir, { recursive: true })
    }

    // Save as MP3 first
    const mp3Path = join(targetDir, filename.endsWith(".mp3") ? filename : `${filename}.mp3`)
    await writeFile(mp3Path, audioBuffer)

    // Convert to WAV for FreeSWITCH compatibility (8kHz mono)
    const wavPath = mp3Path.replace(".mp3", ".wav")
    await execAsync(`ffmpeg -y -i "${mp3Path}" -ar 8000 -ac 1 "${wavPath}" 2>/dev/null`)

    // Fix permissions
    await execAsync(`sudo chown freeswitch:freeswitch "${mp3Path}" "${wavPath}"`)

    // Get relative path for response
    const relativePath = wavPath.replace(SOUNDS_BASE + "/", "")

    return NextResponse.json({
      success: true,
      path: relativePath,
      mp3Path: mp3Path.replace(SOUNDS_BASE + "/", ""),
      filename: filename.replace(".mp3", ".wav"),
    })
  } catch (error) {
    console.error("Error generating speech:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate speech" },
      { status: 500 }
    )
  }
}

