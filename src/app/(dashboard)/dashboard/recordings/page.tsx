"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Mic,
  Play,
  Eye,
  Flag,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  Star,
  Settings,
} from "lucide-react"
import Link from "next/link"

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
  sentiment: string | null
  sentimentScore: number | null
  complianceScore: number | null
  reviewStatus: string
  starRating: number | null
  overallScore: number | null
  createdAt: string
}

interface Stats {
  byReviewStatus: Record<string, number>
  bySentiment: Record<string, { count: number; avgScore: number | null }>
  avgComplianceScore: number | null
}

interface Tenant {
  id: string
  name: string
}

export default function RecordingsPage() {
  const { data: session } = useSession()
  const [recordings, setRecordings] = useState<Recording[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  // Filters
  const [reviewStatus, setReviewStatus] = useState("all")
  const [sentiment, setSentiment] = useState("all")
  const [search, setSearch] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  // Tenant selector for superadmin
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)

  useEffect(() => {
    if (session?.user?.role === "superadmin") {
      fetch("/api/tenants")
        .then((res) => res.json())
        .then((data) => {
          setTenants(data.tenants || [])
          if (data.tenants?.length > 0 && !selectedTenant) {
            setSelectedTenant(data.tenants[0])
          }
        })
    }
  }, [session, selectedTenant])

  const fetchRecordings = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (selectedTenant) params.set("tenantId", selectedTenant.id)
      params.set("page", page.toString())
      params.set("limit", "25")
      if (reviewStatus !== "all") params.set("reviewStatus", reviewStatus)
      if (sentiment !== "all") params.set("sentiment", sentiment)
      if (search) params.set("search", search)
      if (startDate) params.set("startDate", startDate)
      if (endDate) params.set("endDate", endDate)

      const res = await fetch(`/api/recordings?${params}`)
      const data = await res.json()

      setRecordings(data.recordings || [])
      setTotal(data.total || 0)
      setTotalPages(data.totalPages || 1)
      setStats(data.stats || null)
    } catch (error) {
      console.error("Error fetching recordings:", error)
    } finally {
      setLoading(false)
    }
  }, [selectedTenant, page, reviewStatus, sentiment, search, startDate, endDate])

  useEffect(() => {
    if (session?.user?.role === "superadmin" && !selectedTenant) return
    fetchRecordings()
  }, [session, selectedTenant, fetchRecordings])

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-"
    return new Date(dateStr).toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const getSentimentColor = (sentiment: string | null) => {
    switch (sentiment) {
      case "positive":
        return "bg-green-500"
      case "negative":
        return "bg-red-500"
      case "mixed":
        return "bg-yellow-500"
      default:
        return "bg-gray-400"
    }
  }

  const getReviewStatusBadge = (status: string) => {
    switch (status) {
      case "reviewed":
        return <Badge className="bg-green-600">Reviewed</Badge>
      case "flagged":
        return <Badge className="bg-red-600">Flagged</Badge>
      default:
        return <Badge variant="outline">Unreviewed</Badge>
    }
  }

  const getTranscriptionStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="h-4 w-4 text-green-500" />
      case "processing":
        return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
      case "failed":
        return <AlertCircle className="h-4 w-4 text-red-500" />
      default:
        return <Clock className="h-4 w-4 text-gray-400" />
    }
  }

  const renderStars = (rating: number | null) => {
    if (!rating) return "-"
    return (
      <div className="flex">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-4 w-4 ${
              star <= rating ? "text-yellow-400 fill-yellow-400" : "text-gray-300"
            }`}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Mic className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold">Call Recordings</h1>
            <p className="text-muted-foreground">
              Quality assurance and call review
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {session?.user?.role === "superadmin" && tenants.length > 0 && (
            <Select
              value={selectedTenant?.id || ""}
              onValueChange={(value) => {
                const tenant = tenants.find((t) => t.id === value)
                setSelectedTenant(tenant || null)
              }}
            >
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select tenant" />
              </SelectTrigger>
              <SelectContent>
                {tenants.map((tenant) => (
                  <SelectItem key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Link href="/dashboard/recordings/settings">
            <Button variant="outline">
              <Settings className="h-4 w-4 mr-2" />
              QA Settings
            </Button>
          </Link>
          <Button variant="outline" onClick={fetchRecordings}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Recordings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Awaiting Review
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">
                {stats.byReviewStatus?.unreviewed || 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Positive Sentiment
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {stats.bySentiment?.positive?.count || 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Avg Compliance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.avgComplianceScore != null
                  ? `${Math.round(stats.avgComplianceScore)}%`
                  : "-"}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-4 p-4 bg-card rounded-lg border">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-[200px]"
          />
        </div>
        <Select value={reviewStatus} onValueChange={setReviewStatus}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Review Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="unreviewed">Unreviewed</SelectItem>
            <SelectItem value="reviewed">Reviewed</SelectItem>
            <SelectItem value="flagged">Flagged</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sentiment} onValueChange={setSentiment}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Sentiment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sentiment</SelectItem>
            <SelectItem value="positive">Positive</SelectItem>
            <SelectItem value="neutral">Neutral</SelectItem>
            <SelectItem value="negative">Negative</SelectItem>
            <SelectItem value="mixed">Mixed</SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="w-[150px]"
          placeholder="Start date"
        />
        <Input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="w-[150px]"
          placeholder="End date"
        />
        <Button
          variant="ghost"
          onClick={() => {
            setSearch("")
            setReviewStatus("all")
            setSentiment("all")
            setStartDate("")
            setEndDate("")
            setPage(1)
          }}
        >
          Clear Filters
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">Trans.</TableHead>
              <TableHead>Date/Time</TableHead>
              <TableHead>Extension</TableHead>
              <TableHead>Caller</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>Sentiment</TableHead>
              <TableHead>Compliance</TableHead>
              <TableHead>Rating</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : recordings.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8 text-muted-foreground">
                  No recordings found
                </TableCell>
              </TableRow>
            ) : (
              recordings.map((recording) => (
                <TableRow key={recording.id}>
                  <TableCell>
                    {getTranscriptionStatusIcon(recording.transcriptionStatus)}
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {formatDate(recording.callTime)}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{recording.extensionNumber || "-"}</div>
                    {recording.extensionName && (
                      <div className="text-sm text-muted-foreground">
                        {recording.extensionName}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="font-mono">{recording.callerIdNumber || "-"}</div>
                    {recording.callerIdName && (
                      <div className="text-sm text-muted-foreground">
                        {recording.callerIdName}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>{formatDuration(recording.duration)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-3 h-3 rounded-full ${getSentimentColor(
                          recording.sentiment
                        )}`}
                      />
                      <span className="capitalize">
                        {recording.sentiment || "pending"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {recording.complianceScore != null ? (
                      <span
                        className={`font-medium ${
                          recording.complianceScore >= 80
                            ? "text-green-600"
                            : recording.complianceScore >= 50
                            ? "text-yellow-600"
                            : "text-red-600"
                        }`}
                      >
                        {Math.round(recording.complianceScore)}%
                      </span>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell>{renderStars(recording.starRating)}</TableCell>
                  <TableCell>
                    {getReviewStatusBadge(recording.reviewStatus)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={`/dashboard/recordings/${recording.id}`}>
                        <Button variant="ghost" size="icon">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          const audio = new Audio(
                            `/api/recordings/${recording.id}/audio`
                          )
                          audio.play()
                        }}
                      >
                        <Play className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={
                          recording.reviewStatus === "flagged"
                            ? "text-red-500"
                            : ""
                        }
                        onClick={async () => {
                          const newStatus =
                            recording.reviewStatus === "flagged"
                              ? "unreviewed"
                              : "flagged"
                          await fetch(`/api/recordings/${recording.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ reviewStatus: newStatus }),
                          })
                          fetchRecordings()
                        }}
                      >
                        <Flag className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t">
            <div className="text-sm text-muted-foreground">
              Page {page} of {totalPages} ({total} recordings)
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

