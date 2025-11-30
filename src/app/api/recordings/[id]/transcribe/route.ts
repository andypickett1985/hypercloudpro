import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { readFileSync } from "fs"

const ASSEMBLYAI_API_KEY = process.env.ASSEMBLYAI_API_KEY || "839d6516fec34f4f92967512dbaf8671"
const ASSEMBLYAI_BASE_URL = "https://api.assemblyai.com/v2"

// POST /api/recordings/[id]/transcribe - Start transcription
export async function POST(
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

    // Check if already processing
    if (recording.transcriptionStatus === "processing") {
      return NextResponse.json(
        { error: "Transcription already in progress" },
        { status: 400 }
      )
    }

    // Get compliance phrases for this tenant
    const compliancePhrases = await prisma.compliancePhrase.findMany({
      where: { tenantId: recording.tenantId, enabled: true },
    })

    // Update status to processing
    await prisma.callRecording.update({
      where: { id },
      data: { transcriptionStatus: "processing" },
    })

    try {
      // Upload audio file to AssemblyAI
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

      // Start transcription with all features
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

      // Update recording with transcript ID
      await prisma.callRecording.update({
        where: { id },
        data: { transcriptionId: transcript.id },
      })

      return NextResponse.json({
        success: true,
        transcriptId: transcript.id,
        status: transcript.status,
      })
    } catch (error) {
      // Update status to failed
      await prisma.callRecording.update({
        where: { id },
        data: { transcriptionStatus: "failed" },
      })
      throw error
    }
  } catch (error) {
    console.error("Error starting transcription:", error)
    return NextResponse.json(
      { error: "Failed to start transcription" },
      { status: 500 }
    )
  }
}

// GET /api/recordings/[id]/transcribe - Check transcription status and fetch results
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

    if (!recording.transcriptionId) {
      return NextResponse.json({
        status: recording.transcriptionStatus,
        message: "No transcription started",
      })
    }

    // If already completed, return cached data
    if (recording.transcriptionStatus === "completed" && recording.transcription) {
      return NextResponse.json({
        status: "completed",
        transcription: recording.transcription,
        sentiment: recording.sentiment,
        sentimentScore: recording.sentimentScore,
        summary: recording.summary,
        topics: recording.topics,
        complianceResults: recording.complianceResults,
        complianceScore: recording.complianceScore,
      })
    }

    // Check AssemblyAI status
    const statusResponse = await fetch(
      `${ASSEMBLYAI_BASE_URL}/transcript/${recording.transcriptionId}`,
      {
        headers: { Authorization: ASSEMBLYAI_API_KEY },
      }
    )

    if (!statusResponse.ok) {
      throw new Error(`Status check failed: ${await statusResponse.text()}`)
    }

    const transcript = await statusResponse.json()

    if (transcript.status === "completed") {
      // Get compliance phrases for scoring
      const compliancePhrases = await prisma.compliancePhrase.findMany({
        where: { tenantId: recording.tenantId, enabled: true },
      })

      // Process sentiment analysis
      let overallSentiment = "neutral"
      let overallSentimentScore = 0
      const sentimentDetails: { text: string; sentiment: string; confidence: number; speaker?: string }[] = []

      if (transcript.sentiment_analysis_results) {
        const sentiments = transcript.sentiment_analysis_results
        let positiveCount = 0
        let negativeCount = 0
        let neutralCount = 0

        for (const result of sentiments) {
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

      // Extract topics from auto highlights
      const topics: string[] = []
      if (transcript.auto_highlights_result?.results) {
        for (const highlight of transcript.auto_highlights_result.results) {
          if (!topics.includes(highlight.text)) {
            topics.push(highlight.text)
          }
        }
      }

      // Build transcription with speaker labels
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

      // Check compliance phrases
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

      // Update recording with results
      await prisma.callRecording.update({
        where: { id },
        data: {
          transcriptionStatus: "completed",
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
        },
      })

      return NextResponse.json({
        status: "completed",
        transcription: {
          text: transcript.text,
          utterances: transcriptionUtterances,
        },
        sentiment: overallSentiment,
        sentimentScore: overallSentimentScore,
        sentimentDetails: sentimentDetails,
        summary: transcript.summary,
        topics: topics,
        complianceResults: complianceResults,
        complianceScore: complianceScore,
      })
    } else if (transcript.status === "error") {
      await prisma.callRecording.update({
        where: { id },
        data: { transcriptionStatus: "failed" },
      })

      return NextResponse.json({
        status: "failed",
        error: transcript.error,
      })
    }

    // Still processing
    return NextResponse.json({
      status: transcript.status,
    })
  } catch (error) {
    console.error("Error checking transcription:", error)
    return NextResponse.json(
      { error: "Failed to check transcription status" },
      { status: 500 }
    )
  }
}

