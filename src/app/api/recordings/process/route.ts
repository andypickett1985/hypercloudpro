import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { readFileSync, existsSync, readdirSync, statSync } from "fs"
import { join } from "path"

const ASSEMBLYAI_API_KEY = process.env.ASSEMBLYAI_API_KEY || "839d6516fec34f4f92967512dbaf8671"
const ASSEMBLYAI_BASE_URL = "https://api.assemblyai.com/v2"
const RECORDINGS_DIR = process.env.RECORDINGS_DIR || "/usr/local/freeswitch/var/recordings"

// Internal API key for secure cron/webhook calls
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || "pbx-internal-key-2024"

// POST /api/recordings/process - Process pending recordings (called by cron or webhook)
export async function POST(req: NextRequest) {
  // Verify internal API key
  const authHeader = req.headers.get("authorization")
  if (authHeader !== `Bearer ${INTERNAL_API_KEY}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const results = {
      newRecordings: 0,
      startedTranscriptions: 0,
      completedTranscriptions: 0,
      errors: [] as string[],
    }

    // 1. Scan for new recording files and create database entries
    await scanForNewRecordings(results)

    // 2. Start transcription for pending recordings
    await startPendingTranscriptions(results)

    // 3. Check status of processing transcriptions
    await checkProcessingTranscriptions(results)

    return NextResponse.json(results)
  } catch (error) {
    console.error("Error processing recordings:", error)
    return NextResponse.json(
      { error: "Failed to process recordings" },
      { status: 500 }
    )
  }
}

async function scanForNewRecordings(results: { newRecordings: number; errors: string[] }) {
  if (!existsSync(RECORDINGS_DIR)) {
    return
  }

  // Get all tenants
  const tenants = await prisma.tenant.findMany({ select: { id: true, domain: true } })

  // Scan tenant subdirectories
  for (const tenant of tenants) {
    const tenantDir = join(RECORDINGS_DIR, tenant.domain)
    if (!existsSync(tenantDir)) continue

    const files = readdirSync(tenantDir)
    for (const file of files) {
      if (!file.endsWith(".mp3") && !file.endsWith(".wav")) continue

      const filePath = join(tenantDir, file)
      const stat = statSync(filePath)

      // Check if recording already exists in database
      const existing = await prisma.callRecording.findFirst({
        where: { filePath },
      })

      if (!existing) {
        try {
          // Parse filename to extract call info (assuming format: uuid_extension_caller_dest_direction.mp3)
          const parts = file.replace(/\.(mp3|wav)$/, "").split("_")
          const uuid = parts[0] || file
          
          // Try to find matching call record
          const callRecord = await prisma.callRecord.findFirst({
            where: { uuid, tenantId: tenant.id },
          })

          await prisma.callRecording.create({
            data: {
              filePath,
              duration: 0, // Will be updated when transcribed
              fileSize: stat.size,
              extensionNumber: callRecord?.callerExtension || parts[1],
              callerIdNumber: callRecord?.callerIdNumber || parts[2],
              destinationNumber: callRecord?.destinationNumber || parts[3],
              direction: callRecord?.direction || parts[4] || "unknown",
              callTime: callRecord?.startTime || stat.mtime,
              tenantId: tenant.id,
              callRecordId: callRecord?.id,
              transcriptionStatus: "pending",
              reviewStatus: "unreviewed",
            },
          })

          results.newRecordings++
        } catch (err) {
          results.errors.push(`Failed to create recording entry for ${file}: ${err}`)
        }
      }
    }
  }
}

async function startPendingTranscriptions(results: { startedTranscriptions: number; errors: string[] }) {
  // Get pending recordings (limit to avoid overloading)
  const pendingRecordings = await prisma.callRecording.findMany({
    where: { transcriptionStatus: "pending" },
    take: 5, // Process 5 at a time
    orderBy: { createdAt: "asc" },
  })

  for (const recording of pendingRecordings) {
    try {
      if (!existsSync(recording.filePath)) {
        await prisma.callRecording.update({
          where: { id: recording.id },
          data: { transcriptionStatus: "failed" },
        })
        results.errors.push(`File not found: ${recording.filePath}`)
        continue
      }

      // Get compliance phrases for this tenant
      const compliancePhrases = await prisma.compliancePhrase.findMany({
        where: { tenantId: recording.tenantId, enabled: true },
      })

      // Upload audio file
      const audioBuffer = readFileSync(recording.filePath)
      const uploadResponse = await fetch(`${ASSEMBLYAI_BASE_URL}/upload`, {
        method: "POST",
        headers: {
          Authorization: ASSEMBLYAI_API_KEY,
          "Content-Type": "application/octet-stream",
        },
        body: audioBuffer,
      })

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${await uploadResponse.text()}`)
      }

      const { upload_url } = await uploadResponse.json()

      // Start transcription
      const transcriptResponse = await fetch(`${ASSEMBLYAI_BASE_URL}/transcript`, {
        method: "POST",
        headers: {
          Authorization: ASSEMBLYAI_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          audio_url: upload_url,
          speaker_labels: true,
          sentiment_analysis: true,
          auto_highlights: true,
          summarization: true,
          summary_model: "informative",
          summary_type: "bullets",
          word_boost: compliancePhrases.map((p) => p.phrase),
        }),
      })

      if (!transcriptResponse.ok) {
        throw new Error(`Transcription start failed: ${await transcriptResponse.text()}`)
      }

      const transcript = await transcriptResponse.json()

      await prisma.callRecording.update({
        where: { id: recording.id },
        data: {
          transcriptionId: transcript.id,
          transcriptionStatus: "processing",
        },
      })

      results.startedTranscriptions++
    } catch (err) {
      results.errors.push(`Failed to start transcription for ${recording.id}: ${err}`)
      await prisma.callRecording.update({
        where: { id: recording.id },
        data: { transcriptionStatus: "failed" },
      })
    }
  }
}

async function checkProcessingTranscriptions(results: { completedTranscriptions: number; errors: string[] }) {
  // Get processing recordings
  const processingRecordings = await prisma.callRecording.findMany({
    where: { transcriptionStatus: "processing" },
    include: { tenant: true },
  })

  for (const recording of processingRecordings) {
    if (!recording.transcriptionId) continue

    try {
      const statusResponse = await fetch(
        `${ASSEMBLYAI_BASE_URL}/transcript/${recording.transcriptionId}`,
        { headers: { Authorization: ASSEMBLYAI_API_KEY } }
      )

      if (!statusResponse.ok) {
        throw new Error(`Status check failed: ${await statusResponse.text()}`)
      }

      const transcript = await statusResponse.json()

      if (transcript.status === "completed") {
        // Get compliance phrases
        const compliancePhrases = await prisma.compliancePhrase.findMany({
          where: { tenantId: recording.tenantId, enabled: true },
        })

        // Process results
        const processedData = processTranscriptResults(transcript, compliancePhrases)

        await prisma.callRecording.update({
          where: { id: recording.id },
          data: {
            transcriptionStatus: "completed",
            duration: Math.ceil((transcript.audio_duration || 0)),
            ...processedData,
          },
        })

        results.completedTranscriptions++
      } else if (transcript.status === "error") {
        await prisma.callRecording.update({
          where: { id: recording.id },
          data: { transcriptionStatus: "failed" },
        })
        results.errors.push(`Transcription failed for ${recording.id}: ${transcript.error}`)
      }
      // If still processing, do nothing
    } catch (err) {
      results.errors.push(`Failed to check transcription for ${recording.id}: ${err}`)
    }
  }
}

interface CompliancePhrase {
  phrase: string
  required: boolean
}

function processTranscriptResults(
  transcript: {
    text?: string
    utterances?: Array<{
      speaker: string
      text: string
      start: number
      end: number
      confidence: number
    }>
    words?: unknown[]
    sentiment_analysis_results?: Array<{
      text: string
      sentiment: string
      confidence: number
      speaker?: string
    }>
    auto_highlights_result?: {
      results?: Array<{ text: string }>
    }
    summary?: string
  },
  compliancePhrases: CompliancePhrase[]
) {
  // Process sentiment
  let overallSentiment = "neutral"
  let overallSentimentScore = 0
  const sentimentDetails: { text: string; sentiment: string; confidence: number; speaker?: string }[] = []

  if (transcript.sentiment_analysis_results) {
    let positiveCount = 0
    let negativeCount = 0
    let neutralCount = 0

    for (const result of transcript.sentiment_analysis_results) {
      sentimentDetails.push({
        text: result.text,
        sentiment: result.sentiment,
        confidence: result.confidence,
        speaker: result.speaker,
      })

      if (result.sentiment === "POSITIVE") positiveCount++
      else if (result.sentiment === "NEGATIVE") negativeCount++
      else neutralCount++
    }

    const total = positiveCount + negativeCount + neutralCount
    if (total > 0) {
      overallSentimentScore = (positiveCount - negativeCount) / total
      if (overallSentimentScore > 0.2) overallSentiment = "positive"
      else if (overallSentimentScore < -0.2) overallSentiment = "negative"
      else if (positiveCount > 0 && negativeCount > 0) overallSentiment = "mixed"
    }
  }

  // Extract topics
  const topics: string[] = []
  if (transcript.auto_highlights_result?.results) {
    for (const highlight of transcript.auto_highlights_result.results) {
      if (!topics.includes(highlight.text)) {
        topics.push(highlight.text)
      }
    }
  }

  // Build transcription
  const transcriptionUtterances: {
    speaker: string
    text: string
    start: number
    end: number
    confidence: number
  }[] = []

  if (transcript.utterances) {
    for (const utterance of transcript.utterances) {
      transcriptionUtterances.push({
        speaker: utterance.speaker,
        text: utterance.text,
        start: utterance.start,
        end: utterance.end,
        confidence: utterance.confidence,
      })
    }
  }

  // Check compliance
  const fullText = transcript.text?.toLowerCase() || ""
  const complianceResults: { phrase: string; found: boolean; required: boolean }[] = []
  let foundRequired = 0
  let totalRequired = 0

  for (const phrase of compliancePhrases) {
    const found = fullText.includes(phrase.phrase.toLowerCase())
    complianceResults.push({
      phrase: phrase.phrase,
      found,
      required: phrase.required,
    })
    if (phrase.required) {
      totalRequired++
      if (found) foundRequired++
    }
  }

  const complianceScore = totalRequired > 0 ? (foundRequired / totalRequired) * 100 : null

  return {
    transcription: {
      text: transcript.text || "",
      utterances: transcriptionUtterances,
    },
    sentiment: overallSentiment,
    sentimentScore: overallSentimentScore,
    sentimentDetails: sentimentDetails,
    summary: transcript.summary || null,
    topics: topics,
    complianceResults: complianceResults,
    complianceScore: complianceScore,
  }
}

// GET /api/recordings/process - Get processing stats
export async function GET(req: NextRequest) {
  // Verify internal API key
  const authHeader = req.headers.get("authorization")
  if (authHeader !== `Bearer ${INTERNAL_API_KEY}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const stats = await prisma.callRecording.groupBy({
      by: ["transcriptionStatus"],
      _count: true,
    })

    return NextResponse.json({
      stats: stats.reduce((acc, s) => {
        acc[s.transcriptionStatus] = s._count
        return acc
      }, {} as Record<string, number>),
    })
  } catch (error) {
    console.error("Error getting processing stats:", error)
    return NextResponse.json(
      { error: "Failed to get stats" },
      { status: 500 }
    )
  }
}

