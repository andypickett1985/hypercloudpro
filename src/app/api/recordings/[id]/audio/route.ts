import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { createReadStream, statSync } from "fs"
import { Readable } from "stream"

// GET /api/recordings/[id]/audio - Stream audio file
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

    const recording = await prisma.callRecording.findUnique({
      where: { id },
    })

    if (!recording) {
      return NextResponse.json({ error: "Recording not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      recording.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check file exists
    let stat
    try {
      stat = statSync(recording.filePath)
    } catch {
      return NextResponse.json({ error: "Audio file not found" }, { status: 404 })
    }

    // Get content type based on file extension
    const ext = recording.filePath.split(".").pop()?.toLowerCase()
    const contentType =
      ext === "mp3"
        ? "audio/mpeg"
        : ext === "wav"
        ? "audio/wav"
        : ext === "ogg"
        ? "audio/ogg"
        : "application/octet-stream"

    // Handle range requests for seeking
    const rangeHeader = req.headers.get("range")
    
    if (rangeHeader) {
      const parts = rangeHeader.replace(/bytes=/, "").split("-")
      const start = parseInt(parts[0], 10)
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1
      const chunksize = end - start + 1

      const stream = createReadStream(recording.filePath, { start, end })
      const readable = Readable.toWeb(stream) as ReadableStream

      return new NextResponse(readable, {
        status: 206,
        headers: {
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunksize.toString(),
          "Content-Type": contentType,
        },
      })
    }

    // Full file request
    const stream = createReadStream(recording.filePath)
    const readable = Readable.toWeb(stream) as ReadableStream

    return new NextResponse(readable, {
      headers: {
        "Content-Length": stat.size.toString(),
        "Content-Type": contentType,
        "Accept-Ranges": "bytes",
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


