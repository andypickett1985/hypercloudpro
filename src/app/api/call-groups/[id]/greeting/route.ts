import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { writeFile, mkdir } from "fs/promises"
import { existsSync } from "fs"
import { join } from "path"

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || "sk_7c85f47b66166bb26cc4de38728660c6d995219e2bd71135"
const CALLGROUP_SOUNDS_DIR = process.env.CALLGROUP_SOUNDS_DIR || "/usr/local/freeswitch/sounds/callgroups"

// POST /api/call-groups/[id]/greeting - Generate TTS greeting using ElevenLabs
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin" && session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params
    const body = await req.json()
    const { text, voiceId, type } = body // type: 'greeting' | 'queue_announcement'

    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 })
    }

    const callGroup = await prisma.callGroup.findUnique({
      where: { id },
      include: { tenant: true },
    })

    if (!callGroup) {
      return NextResponse.json({ error: "Call group not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      callGroup.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Use provided voiceId or default
    const selectedVoiceId = voiceId || "21m00Tcm4TlvDq8ikWAM" // Rachel voice as default

    // Call ElevenLabs TTS API
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${selectedVoiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_monolingual_v1",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.5,
          },
        }),
      }
    )

    if (!response.ok) {
      const error = await response.text()
      console.error("ElevenLabs TTS error:", error)
      return NextResponse.json(
        { error: "Failed to generate audio" },
        { status: 500 }
      )
    }

    // Get audio data
    const audioBuffer = await response.arrayBuffer()

    // Create directory structure
    const tenantDir = join(CALLGROUP_SOUNDS_DIR, callGroup.tenant.domain)
    if (!existsSync(tenantDir)) {
      await mkdir(tenantDir, { recursive: true })
    }

    const suffix = type === "queue_announcement" ? "_queue" : ""
    const fileName = `${callGroup.id}${suffix}.mp3`
    const filePath = join(tenantDir, fileName)

    // Write audio file
    await writeFile(filePath, Buffer.from(audioBuffer))

    // Update call group with greeting info
    const updateData: Record<string, string | null> = {}
    if (type === "queue_announcement") {
      updateData.queueAnnouncementFile = filePath
    } else {
      updateData.greetingFile = filePath
      updateData.greetingText = text
      updateData.greetingVoiceId = selectedVoiceId
    }

    await prisma.callGroup.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({
      success: true,
      filePath,
      message: "Audio generated successfully",
    })
  } catch (error) {
    console.error("Error generating greeting:", error)
    return NextResponse.json(
      { error: "Failed to generate greeting" },
      { status: 500 }
    )
  }
}

// PUT /api/call-groups/[id]/greeting - Upload audio file
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "superadmin" && session.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params

    const callGroup = await prisma.callGroup.findUnique({
      where: { id },
      include: { tenant: true },
    })

    if (!callGroup) {
      return NextResponse.json({ error: "Call group not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      callGroup.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Get uploaded file
    const formData = await req.formData()
    const file = formData.get("file") as File | null
    const type = formData.get("type") as string | null // greeting, queue_announcement, hold_music, queue_music, ring_music

    if (!file) {
      return NextResponse.json({ error: "File is required" }, { status: 400 })
    }

    // Validate file type
    const validTypes = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/wave", "audio/x-wav"]
    if (!validTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Only MP3 and WAV files are allowed." },
        { status: 400 }
      )
    }

    // Create directory structure
    const tenantDir = join(CALLGROUP_SOUNDS_DIR, callGroup.tenant.domain)
    if (!existsSync(tenantDir)) {
      await mkdir(tenantDir, { recursive: true })
    }

    // Determine file extension and name
    const ext = file.type.includes("wav") ? "wav" : "mp3"
    const suffix = type ? `_${type}` : ""
    const fileName = `${callGroup.id}${suffix}.${ext}`
    const filePath = join(tenantDir, fileName)

    // Write file
    const arrayBuffer = await file.arrayBuffer()
    await writeFile(filePath, Buffer.from(arrayBuffer))

    // Update call group based on type
    const updateData: Record<string, string | null> = {}
    switch (type) {
      case "queue_announcement":
        updateData.queueAnnouncementFile = filePath
        break
      case "hold_music":
        updateData.holdMusicFile = filePath
        break
      case "queue_music":
        updateData.queueMusicFile = filePath
        break
      case "ring_music":
        updateData.ringMusicFile = filePath
        break
      default:
        updateData.greetingFile = filePath
        updateData.greetingText = null
        updateData.greetingVoiceId = null
    }

    await prisma.callGroup.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({
      success: true,
      filePath,
      message: "Audio uploaded successfully",
    })
  } catch (error) {
    console.error("Error uploading audio:", error)
    return NextResponse.json(
      { error: "Failed to upload audio" },
      { status: 500 }
    )
  }
}

// GET /api/call-groups/[id]/greeting - Stream greeting audio
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { id } = await params
    const { searchParams } = new URL(req.url)
    const type = searchParams.get("type") || "greeting"

    const callGroup = await prisma.callGroup.findUnique({
      where: { id },
    })

    if (!callGroup) {
      return NextResponse.json({ error: "Call group not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      callGroup.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Get the appropriate file path
    let filePath: string | null = null
    switch (type) {
      case "queue_announcement":
        filePath = callGroup.queueAnnouncementFile
        break
      case "hold_music":
        filePath = callGroup.holdMusicFile
        break
      case "queue_music":
        filePath = callGroup.queueMusicFile
        break
      case "ring_music":
        filePath = callGroup.ringMusicFile
        break
      default:
        filePath = callGroup.greetingFile
    }

    if (!filePath || !existsSync(filePath)) {
      return NextResponse.json({ error: "No audio file" }, { status: 404 })
    }

    const { createReadStream, statSync } = await import("fs")
    const { Readable } = await import("stream")

    const stat = statSync(filePath)
    const ext = filePath.split(".").pop()?.toLowerCase()
    const contentType = ext === "wav" ? "audio/wav" : "audio/mpeg"

    const stream = createReadStream(filePath)
    const readable = Readable.toWeb(stream) as ReadableStream

    return new NextResponse(readable, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": stat.size.toString(),
      },
    })
  } catch (error) {
    console.error("Error streaming audio:", error)
    return NextResponse.json(
      { error: "Failed to stream audio" },
      { status: 500 }
    )
  }
}


