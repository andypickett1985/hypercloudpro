import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

// GET /api/recordings/[id] - Get a single recording with full details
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
      include: {
        callRecord: true,
        tenant: {
          select: { id: true, name: true, domain: true },
        },
      },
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

    // Get QA criteria for this tenant
    const qaCriteria = await prisma.qACriterion.findMany({
      where: { tenantId: recording.tenantId, enabled: true },
      orderBy: { sortOrder: "asc" },
    })

    // Get compliance phrases for this tenant
    const compliancePhrases = await prisma.compliancePhrase.findMany({
      where: { tenantId: recording.tenantId, enabled: true },
      orderBy: { sortOrder: "asc" },
    })

    return NextResponse.json({
      recording,
      qaCriteria,
      compliancePhrases,
    })
  } catch (error) {
    console.error("Error fetching recording:", error)
    return NextResponse.json(
      { error: "Failed to fetch recording" },
      { status: 500 }
    )
  }
}

// PATCH /api/recordings/[id] - Update recording (review, scores, etc.)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { id } = await params
    const body = await req.json()

    // Get existing recording
    const existing = await prisma.callRecording.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Recording not found" }, { status: 404 })
    }

    // Check access
    if (
      session.user.role !== "superadmin" &&
      existing.tenantId !== session.user.tenantId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const {
      reviewStatus,
      reviewNotes,
      starRating,
      criteriaScores,
      // Transcription fields (usually set by the transcription service)
      transcriptionId,
      transcriptionStatus,
      transcription,
      sentiment,
      sentimentScore,
      sentimentDetails,
      summary,
      topics,
      complianceResults,
      complianceScore,
    } = body

    // Build update data
    const updateData: Record<string, unknown> = {}

    // Review fields
    if (reviewStatus !== undefined) {
      updateData.reviewStatus = reviewStatus
      if (reviewStatus === "reviewed" || reviewStatus === "flagged") {
        updateData.reviewedBy = session.user.id
        updateData.reviewedAt = new Date()
      }
    }
    if (reviewNotes !== undefined) updateData.reviewNotes = reviewNotes
    if (starRating !== undefined) updateData.starRating = starRating
    if (criteriaScores !== undefined) {
      updateData.criteriaScores = criteriaScores
      
      // Calculate overall score from criteria
      if (criteriaScores && Array.isArray(criteriaScores)) {
        const qaCriteria = await prisma.qACriterion.findMany({
          where: { tenantId: existing.tenantId, enabled: true },
        })
        
        let totalWeight = 0
        let weightedSum = 0
        
        for (const score of criteriaScores as { criterionId: string; score: number }[]) {
          const criterion = qaCriteria.find(c => c.id === score.criterionId)
          if (criterion) {
            const normalizedScore = (score.score / criterion.maxScore) * 100
            weightedSum += normalizedScore * criterion.weight
            totalWeight += criterion.weight
          }
        }
        
        if (totalWeight > 0) {
          updateData.overallScore = weightedSum / totalWeight
        }
      }
    }

    // Transcription fields (from AI processing)
    if (transcriptionId !== undefined) updateData.transcriptionId = transcriptionId
    if (transcriptionStatus !== undefined) updateData.transcriptionStatus = transcriptionStatus
    if (transcription !== undefined) updateData.transcription = transcription
    if (sentiment !== undefined) updateData.sentiment = sentiment
    if (sentimentScore !== undefined) updateData.sentimentScore = sentimentScore
    if (sentimentDetails !== undefined) updateData.sentimentDetails = sentimentDetails
    if (summary !== undefined) updateData.summary = summary
    if (topics !== undefined) updateData.topics = topics
    if (complianceResults !== undefined) updateData.complianceResults = complianceResults
    if (complianceScore !== undefined) updateData.complianceScore = complianceScore

    const recording = await prisma.callRecording.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json(recording)
  } catch (error) {
    console.error("Error updating recording:", error)
    return NextResponse.json(
      { error: "Failed to update recording" },
      { status: 500 }
    )
  }
}

// DELETE /api/recordings/[id] - Delete a recording
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { id } = await params

    // Get existing recording
    const existing = await prisma.callRecording.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Recording not found" }, { status: 404 })
    }

    // Check access - only superadmin can delete
    if (session.user.role !== "superadmin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Delete from database
    await prisma.callRecording.delete({
      where: { id },
    })

    // Optionally delete file from filesystem
    // const fs = await import('fs/promises')
    // await fs.unlink(existing.filePath).catch(() => {})

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting recording:", error)
    return NextResponse.json(
      { error: "Failed to delete recording" },
      { status: 500 }
    )
  }
}


