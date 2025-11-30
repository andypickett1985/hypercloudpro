import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { readFile, writeFile, mkdir, rename } from "fs/promises"
import { join, dirname, basename } from "path"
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
    const { sourcePath, voiceId, outputFilename, replaceOriginal } = body

    if (!sourcePath || !voiceId) {
      return NextResponse.json(
        { error: "Missing required fields: sourcePath, voiceId" },
        { status: 400 }
      )
    }

    // Read source audio file
    const sourceFullPath = join(SOUNDS_BASE, sourcePath)
    if (!existsSync(sourceFullPath)) {
      return NextResponse.json({ error: "Source file not found" }, { status: 404 })
    }

    // Convert source to MP3 if needed for the API
    let sourceAudioPath = sourceFullPath
    const tempMp3 = `/tmp/sts_source_${Date.now()}.mp3`
    
    if (!sourceFullPath.endsWith(".mp3")) {
      await execAsync(`ffmpeg -y -i "${sourceFullPath}" "${tempMp3}" 2>/dev/null`)
      sourceAudioPath = tempMp3
    }

    // Read source audio
    const sourceAudio = await readFile(sourceAudioPath)

    // Use ElevenLabs Speech-to-Speech API
    const formData = new FormData()
    formData.append("audio", new Blob([sourceAudio], { type: "audio/mpeg" }), "audio.mp3")
    formData.append("model_id", "eleven_english_sts_v2")
    formData.append("voice_settings", JSON.stringify({
      stability: 0.5,
      similarity_boost: 0.75,
    }))

    const response = await fetch(`https://api.elevenlabs.io/v1/speech-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Accept": "audio/mpeg",
      },
      body: formData,
    })

    // Clean up temp file
    if (sourceAudioPath === tempMp3) {
      await execAsync(`rm -f "${tempMp3}"`)
    }

    if (!response.ok) {
      const errorText = await response.text()
      console.error("ElevenLabs STS error:", errorText)
      
      // Check if STS is not available
      if (response.status === 422 || response.status === 400) {
        return NextResponse.json(
          { error: "Speech-to-Speech may not be available for this voice or account" },
          { status: 400 }
        )
      }
      
      throw new Error(`ElevenLabs API error: ${response.status}`)
    }

    // Get audio data
    const audioBuffer = Buffer.from(await response.arrayBuffer())

    // Determine output path
    let outputPath: string
    let outputDir: string

    if (replaceOriginal && sourcePath.startsWith("custom/")) {
      // Backup original and replace
      const backupPath = sourceFullPath.replace(/\.wav$/, "_backup.wav")
      if (!existsSync(backupPath)) {
        await rename(sourceFullPath, backupPath)
      }
      outputPath = sourceFullPath.replace(/\.wav$/, "")
      outputDir = dirname(sourceFullPath)
    } else {
      // Save to custom folder
      const finalName = outputFilename || `sts_${Date.now()}_${basename(sourcePath)}`
      outputDir = CUSTOM_SOUNDS
      outputPath = join(outputDir, finalName.replace(/\.(wav|mp3)$/, ""))
    }

    if (!existsSync(outputDir)) {
      await mkdir(outputDir, { recursive: true })
    }

    // Save MP3
    const mp3Path = outputPath + ".mp3"
    await writeFile(mp3Path, audioBuffer)

    // Convert to WAV (8kHz mono for FreeSWITCH)
    const wavPath = outputPath + ".wav"
    await execAsync(`ffmpeg -y -i "${mp3Path}" -ar 8000 -ac 1 "${wavPath}" 2>/dev/null`)

    // Fix permissions
    await execAsync(`sudo chown freeswitch:freeswitch "${mp3Path}" "${wavPath}"`)

    return NextResponse.json({
      success: true,
      path: wavPath.replace(SOUNDS_BASE + "/", ""),
      mp3Path: mp3Path.replace(SOUNDS_BASE + "/", ""),
      replaced: replaceOriginal,
    })
  } catch (error) {
    console.error("Error in speech-to-speech:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process speech" },
      { status: 500 }
    )
  }
}

