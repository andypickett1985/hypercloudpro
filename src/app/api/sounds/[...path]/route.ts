import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { readFile, unlink } from "fs/promises"
import { join, extname } from "path"
import { existsSync } from "fs"

const SOUNDS_BASE = "/usr/local/freeswitch/share/freeswitch/sounds"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { path } = await params
    const filePath = join(SOUNDS_BASE, ...path)

    if (!existsSync(filePath)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 })
    }

    // Security check - ensure path is within sounds directory
    if (!filePath.startsWith(SOUNDS_BASE)) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 })
    }

    const buffer = await readFile(filePath)
    const ext = extname(filePath).toLowerCase()
    
    const mimeTypes: Record<string, string> = {
      ".wav": "audio/wav",
      ".mp3": "audio/mpeg",
      ".ogg": "audio/ogg",
      ".gsm": "audio/x-gsm",
    }

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": mimeTypes[ext] || "application/octet-stream",
        "Content-Length": buffer.length.toString(),
        "Content-Disposition": `inline; filename="${path[path.length - 1]}"`,
      },
    })
  } catch (error) {
    console.error("Error reading sound file:", error)
    return NextResponse.json({ error: "Failed to read file" }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { path } = await params
    const filePath = join(SOUNDS_BASE, ...path)

    // Only allow deleting custom sounds
    if (!filePath.includes("/custom/")) {
      return NextResponse.json({ error: "Can only delete custom sounds" }, { status: 400 })
    }

    if (!existsSync(filePath)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 })
    }

    // Security check
    if (!filePath.startsWith(SOUNDS_BASE)) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 })
    }

    await unlink(filePath)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting sound file:", error)
    return NextResponse.json({ error: "Failed to delete file" }, { status: 500 })
  }
}

