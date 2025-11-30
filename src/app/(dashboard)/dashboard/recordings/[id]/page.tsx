"use client"

import { useState, useEffect, useRef, useCallback, use } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"
import {
  ArrowLeft,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Flag,
  CheckCircle2,
  Star,
  Clock,
  User,
  Phone,
  AlertTriangle,
  Loader2,
  Save,
  RefreshCw,
  Check,
  X,
} from "lucide-react"
import Link from "next/link"

interface Utterance {
  speaker: string
  text: string
  start: number
  end: number
  confidence: number
}

interface ComplianceResult {
  phrase: string
  found: boolean
  required: boolean
}

interface QACriterion {
  id: string
  name: string
  description: string | null
  weight: number
  maxScore: number
}

interface Recording {
  id: string
  filePath: string
  duration: number
  extensionNumber: string | null
  extensionName: string | null
  callerIdNumber: string | null
  callerIdName: string | null
  destinationNumber: string | null
  direction: string | null
  callTime: string | null
  transcriptionStatus: string
  transcriptionId: string | null
  transcription: {
    text: string
    utterances: Utterance[]
  } | null
  sentiment: string | null
  sentimentScore: number | null
  sentimentDetails: Array<{
    text: string
    sentiment: string
    confidence: number
    speaker?: string
  }> | null
  summary: string | null
  topics: string[] | null
  complianceResults: ComplianceResult[] | null
  complianceScore: number | null
  reviewStatus: string
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNotes: string | null
  starRating: number | null
  criteriaScores: Array<{ criterionId: string; score: number }> | null
  overallScore: number | null
  tenantId: string
}

export default function RecordingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const audioRef = useRef<HTMLAudioElement>(null)

  const [recording, setRecording] = useState<Recording | null>(null)
  const [qaCriteria, setQaCriteria] = useState<QACriterion[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [transcribing, setTranscribing] = useState(false)

  // Audio player state
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [audioDuration, setAudioDuration] = useState(0)

  // Review form state
  const [reviewStatus, setReviewStatus] = useState("unreviewed")
  const [reviewNotes, setReviewNotes] = useState("")
  const [starRating, setStarRating] = useState(0)
  const [criteriaScores, setCriteriaScores] = useState<
    Record<string, number>
  >({})

  const fetchRecording = useCallback(async () => {
    try {
      const res = await fetch(`/api/recordings/${id}`)
      const data = await res.json()

      if (data.recording) {
        setRecording(data.recording)
        setReviewStatus(data.recording.reviewStatus || "unreviewed")
        setReviewNotes(data.recording.reviewNotes || "")
        setStarRating(data.recording.starRating || 0)

        // Initialize criteria scores
        const scores: Record<string, number> = {}
        if (data.recording.criteriaScores) {
          for (const score of data.recording.criteriaScores) {
            scores[score.criterionId] = score.score
          }
        }
        setCriteriaScores(scores)
      }

      if (data.qaCriteria) {
        setQaCriteria(data.qaCriteria)
      }
    } catch (error) {
      console.error("Error fetching recording:", error)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchRecording()
  }, [fetchRecording])

  // Audio player controls
  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause()
      } else {
        audioRef.current.play()
      }
      setIsPlaying(!isPlaying)
    }
  }

  const skipTime = (seconds: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = Math.max(
        0,
        Math.min(audioDuration, audioRef.current.currentTime + seconds)
      )
    }
  }

  const seekTo = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time / 1000 // Convert ms to seconds
    }
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  // Start transcription
  const startTranscription = async () => {
    setTranscribing(true)
    try {
      await fetch(`/api/recordings/${id}/transcribe`, { method: "POST" })
      // Poll for completion
      const pollInterval = setInterval(async () => {
        const res = await fetch(`/api/recordings/${id}/transcribe`)
        const data = await res.json()
        if (data.status === "completed" || data.status === "failed") {
          clearInterval(pollInterval)
          setTranscribing(false)
          fetchRecording()
        }
      }, 3000)
    } catch (error) {
      console.error("Error starting transcription:", error)
      setTranscribing(false)
    }
  }

  // Save review
  const saveReview = async () => {
    setSaving(true)
    try {
      await fetch(`/api/recordings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewStatus,
          reviewNotes,
          starRating: starRating || null,
          criteriaScores: Object.entries(criteriaScores).map(
            ([criterionId, score]) => ({
              criterionId,
              score,
            })
          ),
        }),
      })
      await fetchRecording()
    } catch (error) {
      console.error("Error saving review:", error)
    } finally {
      setSaving(false)
    }
  }

  const getSentimentColor = (sentiment: string | null) => {
    switch (sentiment) {
      case "positive":
        return "text-green-500"
      case "negative":
        return "text-red-500"
      case "mixed":
        return "text-yellow-500"
      default:
        return "text-gray-500"
    }
  }

  const getSpeakerColor = (speaker: string) => {
    return speaker === "A" ? "bg-blue-500" : "bg-purple-500"
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!recording) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Recording not found</p>
        <Button variant="outline" className="mt-4" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Go Back
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/recordings">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Recording Review</h1>
            <p className="text-muted-foreground">
              {recording.callTime
                ? new Date(recording.callTime).toLocaleString("en-GB")
                : "Unknown date"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            className={
              recording.reviewStatus === "reviewed"
                ? "bg-green-600"
                : recording.reviewStatus === "flagged"
                ? "bg-red-600"
                : ""
            }
            variant={recording.reviewStatus === "unreviewed" ? "outline" : "default"}
          >
            {recording.reviewStatus}
          </Badge>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Audio & Transcription */}
        <div className="lg:col-span-2 space-y-6">
          {/* Call Info */}
          <Card>
            <CardContent className="pt-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Extension</div>
                    <div className="font-medium">
                      {recording.extensionNumber || "-"}
                      {recording.extensionName && ` (${recording.extensionName})`}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Caller</div>
                    <div className="font-medium font-mono">
                      {recording.callerIdNumber || "-"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Duration</div>
                    <div className="font-medium">{formatTime(recording.duration)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className={`w-3 h-3 rounded-full ${
                      recording.sentiment === "positive"
                        ? "bg-green-500"
                        : recording.sentiment === "negative"
                        ? "bg-red-500"
                        : recording.sentiment === "mixed"
                        ? "bg-yellow-500"
                        : "bg-gray-400"
                    }`}
                  />
                  <div>
                    <div className="text-sm text-muted-foreground">Sentiment</div>
                    <div className={`font-medium capitalize ${getSentimentColor(recording.sentiment)}`}>
                      {recording.sentiment || "Pending"}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Audio Player */}
          <Card>
            <CardContent className="pt-6">
              <audio
                ref={audioRef}
                src={`/api/recordings/${recording.id}/audio`}
                onTimeUpdate={(e) =>
                  setCurrentTime((e.target as HTMLAudioElement).currentTime)
                }
                onLoadedMetadata={(e) =>
                  setAudioDuration((e.target as HTMLAudioElement).duration)
                }
                onEnded={() => setIsPlaying(false)}
              />
              <div className="space-y-4">
                <Slider
                  value={[currentTime]}
                  max={audioDuration || 100}
                  step={0.1}
                  onValueChange={([value]) => {
                    if (audioRef.current) {
                      audioRef.current.currentTime = value
                    }
                  }}
                  className="cursor-pointer"
                />
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(audioDuration)}</span>
                </div>
                <div className="flex items-center justify-center gap-4">
                  <Button variant="outline" size="icon" onClick={() => skipTime(-10)}>
                    <SkipBack className="h-4 w-4" />
                  </Button>
                  <Button size="icon" onClick={togglePlay}>
                    {isPlaying ? (
                      <Pause className="h-5 w-5" />
                    ) : (
                      <Play className="h-5 w-5" />
                    )}
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => skipTime(10)}>
                    <SkipForward className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Transcription */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Transcription</CardTitle>
              {recording.transcriptionStatus === "pending" && (
                <Button
                  size="sm"
                  onClick={startTranscription}
                  disabled={transcribing}
                >
                  {transcribing ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  Start Transcription
                </Button>
              )}
              {recording.transcriptionStatus === "processing" && (
                <Badge variant="outline">
                  <Loader2 className="h-3 w-3 animate-spin mr-2" />
                  Processing...
                </Badge>
              )}
            </CardHeader>
            <CardContent>
              {recording.transcription?.utterances ? (
                <div className="space-y-3 max-h-[400px] overflow-y-auto">
                  {recording.transcription.utterances.map((utterance, idx) => (
                    <div
                      key={idx}
                      className="flex gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => seekTo(utterance.start)}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ${getSpeakerColor(
                          utterance.speaker
                        )}`}
                      >
                        {utterance.speaker}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs text-muted-foreground">
                            Speaker {utterance.speaker}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatTime(utterance.start / 1000)}
                          </span>
                        </div>
                        <p className="text-sm">{utterance.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  {recording.transcriptionStatus === "failed"
                    ? "Transcription failed. Please try again."
                    : "No transcription available yet."}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Scoring & Review */}
        <div className="space-y-6">
          {/* AI Summary */}
          {recording.summary && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">AI Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground whitespace-pre-line">
                  {recording.summary}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Topics */}
          {recording.topics && recording.topics.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Topics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {recording.topics.map((topic, idx) => (
                    <Badge key={idx} variant="secondary">
                      {topic}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Compliance */}
          {recording.complianceResults && recording.complianceResults.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Compliance</CardTitle>
                {recording.complianceScore !== null && (
                  <Badge
                    className={
                      recording.complianceScore >= 80
                        ? "bg-green-600"
                        : recording.complianceScore >= 50
                        ? "bg-yellow-600"
                        : "bg-red-600"
                    }
                  >
                    {Math.round(recording.complianceScore)}%
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {recording.complianceResults.map((result, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2">
                        {result.found ? (
                          <Check className="h-4 w-4 text-green-500" />
                        ) : (
                          <X className="h-4 w-4 text-red-500" />
                        )}
                        <span
                          className={result.found ? "" : "text-muted-foreground"}
                        >
                          {result.phrase}
                        </span>
                      </div>
                      {result.required && (
                        <Badge variant="outline" className="text-xs">
                          Required
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Star Rating */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quick Rating</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex justify-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setStarRating(star === starRating ? 0 : star)}
                    className="p-1 hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`h-8 w-8 ${
                        star <= starRating
                          ? "text-yellow-400 fill-yellow-400"
                          : "text-gray-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Criteria Scoring */}
          {qaCriteria.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Criteria Scoring</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {qaCriteria.map((criterion) => (
                  <div key={criterion.id}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">{criterion.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {criteriaScores[criterion.id] || 0}/{criterion.maxScore}
                      </span>
                    </div>
                    <Slider
                      value={[criteriaScores[criterion.id] || 0]}
                      max={criterion.maxScore}
                      step={1}
                      onValueChange={([value]) =>
                        setCriteriaScores((prev) => ({
                          ...prev,
                          [criterion.id]: value,
                        }))
                      }
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Review Notes */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Review Notes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="Add notes about this call..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={4}
              />
              <div className="flex gap-2">
                <Button
                  variant={reviewStatus === "reviewed" ? "default" : "outline"}
                  className={
                    reviewStatus === "reviewed" ? "bg-green-600 hover:bg-green-700" : ""
                  }
                  onClick={() =>
                    setReviewStatus(
                      reviewStatus === "reviewed" ? "unreviewed" : "reviewed"
                    )
                  }
                >
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Reviewed
                </Button>
                <Button
                  variant={reviewStatus === "flagged" ? "default" : "outline"}
                  className={
                    reviewStatus === "flagged" ? "bg-red-600 hover:bg-red-700" : ""
                  }
                  onClick={() =>
                    setReviewStatus(
                      reviewStatus === "flagged" ? "unreviewed" : "flagged"
                    )
                  }
                >
                  <Flag className="h-4 w-4 mr-2" />
                  Flag
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Save Button */}
          <Button className="w-full" onClick={saveReview} disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save Review
          </Button>

          {/* Overall Score */}
          {recording.overallScore !== null && (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-sm text-muted-foreground mb-1">
                    Overall Score
                  </div>
                  <div
                    className={`text-3xl font-bold ${
                      recording.overallScore >= 80
                        ? "text-green-500"
                        : recording.overallScore >= 50
                        ? "text-yellow-500"
                        : "text-red-500"
                    }`}
                  >
                    {Math.round(recording.overallScore)}%
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

