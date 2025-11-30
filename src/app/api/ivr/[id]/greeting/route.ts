import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { writeFile, mkdir } from "fs/promises"
import { existsSync } from "fs"
import { join } from "path"

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || "sk_7c85f47b66166bb26cc4de38728660c6d995219e2bd71135"
const IVR_SOUNDS_DIR = process.env.IVR_SOUNDS_DIR || "/usr/local/freeswitch/sounds/ivr"

// POST /api/ivr/[id]/greeting - Generate TTS greeting using ElevenLabs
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
    const { text, voiceId } = body

    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 })
    }

    const ivrMenu = await prisma.ivrMenu.findUnique({
      where: { id },
      include: { tenant: true },
    })

    if (!ivrMenu) {
      return NextResponse.json({ error: "IVR menu not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      ivrMenu.tenantId !== session.user.tenantId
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

    // Create directory structure: /ivr/{tenant_domain}/{ivr_id}.mp3
    const tenantDir = join(IVR_SOUNDS_DIR, ivrMenu.tenant.domain)
    if (!existsSync(tenantDir)) {
      await mkdir(tenantDir, { recursive: true })
    }

    const fileName = `${ivrMenu.id}.mp3`
    const filePath = join(tenantDir, fileName)

    // Write audio file
    await writeFile(filePath, Buffer.from(audioBuffer))

    // Update IVR menu with greeting info
    await prisma.ivrMenu.update({
      where: { id },
      data: {
        greetingType: "tts",
        greetingText: text,
        greetingFile: filePath,
        greetingVoiceId: selectedVoiceId,
      },
    })

    return NextResponse.json({
      success: true,
      filePath,
      message: "Greeting generated successfully",
    })
  } catch (error) {
    console.error("Error generating greeting:", error)
    return NextResponse.json(
      { error: "Failed to generate greeting" },
      { status: 500 }
    )
  }
}

// PUT /api/ivr/[id]/greeting - Upload audio greeting file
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

    const ivrMenu = await prisma.ivrMenu.findUnique({
      where: { id },
      include: { tenant: true },
    })

    if (!ivrMenu) {
      return NextResponse.json({ error: "IVR menu not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      ivrMenu.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Get uploaded file
    const formData = await req.formData()
    const file = formData.get("file") as File | null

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
    const tenantDir = join(IVR_SOUNDS_DIR, ivrMenu.tenant.domain)
    if (!existsSync(tenantDir)) {
      await mkdir(tenantDir, { recursive: true })
    }

    // Determine file extension
    const ext = file.type.includes("wav") ? "wav" : "mp3"
    const fileName = `${ivrMenu.id}.${ext}`
    const filePath = join(tenantDir, fileName)

    // Write file
    const arrayBuffer = await file.arrayBuffer()
    await writeFile(filePath, Buffer.from(arrayBuffer))

    // Update IVR menu
    await prisma.ivrMenu.update({
      where: { id },
      data: {
        greetingType: "upload",
        greetingFile: filePath,
        greetingText: null,
        greetingVoiceId: null,
      },
    })

    return NextResponse.json({
      success: true,
      filePath,
      message: "Greeting uploaded successfully",
    })
  } catch (error) {
    console.error("Error uploading greeting:", error)
    return NextResponse.json(
      { error: "Failed to upload greeting" },
      { status: 500 }
    )
  }
}

// GET /api/ivr/[id]/greeting - Stream greeting audio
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

    const ivrMenu = await prisma.ivrMenu.findUnique({
      where: { id },
    })

    if (!ivrMenu) {
      return NextResponse.json({ error: "IVR menu not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      ivrMenu.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (!ivrMenu.greetingFile || !existsSync(ivrMenu.greetingFile)) {
      return NextResponse.json({ error: "No greeting file" }, { status: 404 })
    }

    const { createReadStream, statSync } = await import("fs")
    const { Readable } = await import("stream")

    const stat = statSync(ivrMenu.greetingFile)
    const ext = ivrMenu.greetingFile.split(".").pop()?.toLowerCase()
    const contentType = ext === "wav" ? "audio/wav" : "audio/mpeg"

    const stream = createReadStream(ivrMenu.greetingFile)
    const readable = Readable.toWeb(stream) as ReadableStream

    return new NextResponse(readable, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": stat.size.toString(),
      },
    })
  } catch (error) {
    console.error("Error streaming greeting:", error)
    return NextResponse.json(
      { error: "Failed to stream greeting" },
      { status: 500 }
    )
  }
}


