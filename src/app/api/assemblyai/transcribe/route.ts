import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { readFile } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"

const ASSEMBLYAI_API_KEY = process.env.ASSEMBLYAI_API_KEY || ""
const SOUNDS_BASE = "/usr/local/freeswitch/share/freeswitch/sounds"

export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!ASSEMBLYAI_API_KEY) {
    return NextResponse.json({ error: "AssemblyAI API key not configured" }, { status: 500 })
  }

  try {
    const body = await req.json()
    const { soundPath } = body

    if (!soundPath) {
      return NextResponse.json({ error: "Sound path required" }, { status: 400 })
    }

    // Read the audio file
    const fullPath = join(SOUNDS_BASE, soundPath)
    if (!existsSync(fullPath)) {
      return NextResponse.json({ error: "Sound file not found" }, { status: 404 })
    }

    // Security check
    if (!fullPath.startsWith(SOUNDS_BASE)) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 })
    }

    const audioBuffer = await readFile(fullPath)

    // Step 1: Upload the file to AssemblyAI
    const uploadResponse = await fetch("https://api.assemblyai.com/v2/upload", {
      method: "POST",
      headers: {
        "Authorization": ASSEMBLYAI_API_KEY,
        "Content-Type": "application/octet-stream",
      },
      body: audioBuffer,
    })

    if (!uploadResponse.ok) {
      throw new Error(`Upload failed: ${uploadResponse.status}`)
    }

    const uploadData = await uploadResponse.json()
    const audioUrl = uploadData.upload_url

    // Step 2: Request transcription
    const transcriptResponse = await fetch("https://api.assemblyai.com/v2/transcript", {
      method: "POST",
      headers: {
        "Authorization": ASSEMBLYAI_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        audio_url: audioUrl,
        language_detection: true,
      }),
    })

    if (!transcriptResponse.ok) {
      throw new Error(`Transcription request failed: ${transcriptResponse.status}`)
    }

    const transcriptData = await transcriptResponse.json()
    const transcriptId = transcriptData.id

    // Step 3: Poll for completion (with timeout)
    const maxAttempts = 60 // 60 seconds max
    let attempts = 0
    let transcript = null

    while (attempts < maxAttempts) {
      const pollResponse = await fetch(`https://api.assemblyai.com/v2/transcript/${transcriptId}`, {
        headers: {
          "Authorization": ASSEMBLYAI_API_KEY,
        },
      })

      if (!pollResponse.ok) {
        throw new Error(`Polling failed: ${pollResponse.status}`)
      }

      const pollData = await pollResponse.json()

      if (pollData.status === "completed") {
        transcript = pollData
        break
      } else if (pollData.status === "error") {
        throw new Error(pollData.error || "Transcription failed")
      }

      // Wait 1 second before polling again
      await new Promise((resolve) => setTimeout(resolve, 1000))
      attempts++
    }

    if (!transcript) {
      throw new Error("Transcription timed out")
    }

    return NextResponse.json({
      success: true,
      text: transcript.text,
      confidence: transcript.confidence,
      words: transcript.words,
      duration: transcript.audio_duration,
    })
  } catch (error) {
    console.error("Transcription error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Transcription failed" },
      { status: 500 }
    )
  }
}

