"use client"

import { useState, useEffect, useRef } from "react"
import { useSession } from "next-auth/react"
import { 
  Volume2, Upload, Play, Pause, Trash2, RefreshCw, 
  Mic, Wand2, FolderOpen, Search, ChevronDown, ChevronRight,
  FileAudio, Sparkles, ArrowRight, FileText, X
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface SoundFile {
  name: string
  path: string
  category: string
  size: number
  modified: string
  isCustom: boolean
}

interface Voice {
  id: string
  name: string
  category: string
  labels: Record<string, string>
  preview_url: string
  description: string
}

export default function SystemSoundsPage() {
  const { data: session } = useSession()
  const [sounds, setSounds] = useState<SoundFile[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [playingPath, setPlayingPath] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  
  // ElevenLabs state
  const [voices, setVoices] = useState<Voice[]>([])
  const [selectedVoice, setSelectedVoice] = useState<string>("")
  const [ttsText, setTtsText] = useState("")
  const [ttsFilename, setTtsFilename] = useState("")
  const [generating, setGenerating] = useState(false)
  
  // STS state
  const [stsSource, setStsSource] = useState<SoundFile | null>(null)
  const [stsMode, setStsMode] = useState(false)
  
  // Transcription state
  const [transcribing, setTranscribing] = useState(false)
  const [transcriptionSound, setTranscriptionSound] = useState<SoundFile | null>(null)
  const [transcriptionResult, setTranscriptionResult] = useState<{
    text: string
    confidence: number
    duration: number
  } | null>(null)
  
  // Upload state
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  // Expanded categories
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(["custom"]))

  const isSuperadmin = session?.user?.role === "superadmin"

  useEffect(() => {
    if (isSuperadmin) {
      loadSounds()
      loadCategories()
      loadVoices()
    }
  }, [isSuperadmin])

  async function loadSounds() {
    setLoading(true)
    try {
      const url = selectedCategory 
        ? `/api/sounds?category=${selectedCategory}`
        : "/api/sounds"
      const res = await fetch(url)
      if (res.ok) {
        const data = await res.json()
        setSounds(data.sounds || [])
      }
    } catch (error) {
      console.error("Failed to load sounds:", error)
    } finally {
      setLoading(false)
    }
  }

  async function loadCategories() {
    try {
      const res = await fetch("/api/sounds?categories=true")
      if (res.ok) {
        const data = await res.json()
        setCategories(data.categories || [])
      }
    } catch (error) {
      console.error("Failed to load categories:", error)
    }
  }

  async function loadVoices() {
    try {
      const res = await fetch("/api/elevenlabs/voices")
      if (res.ok) {
        const data = await res.json()
        setVoices(data.voices || [])
        if (data.voices?.length > 0) {
          setSelectedVoice(data.voices[0].id)
        }
      }
    } catch (error) {
      console.error("Failed to load voices:", error)
    }
  }

  function playSound(path: string) {
    if (playingPath === path) {
      audioRef.current?.pause()
      setPlayingPath(null)
      return
    }

    if (audioRef.current) {
      audioRef.current.pause()
    }

    const audio = new Audio(`/api/sounds/${path}`)
    audio.onended = () => setPlayingPath(null)
    audio.onerror = () => setPlayingPath(null)
    audio.play()
    audioRef.current = audio
    setPlayingPath(path)
  }

  async function deleteSound(path: string) {
    if (!confirm("Are you sure you want to delete this sound?")) return

    try {
      const res = await fetch(`/api/sounds/${path}`, { method: "DELETE" })
      if (res.ok) {
        setSounds(sounds.filter(s => s.path !== path))
      } else {
        const data = await res.json()
        alert(data.error || "Failed to delete sound")
      }
    } catch (error) {
      alert("Failed to delete sound")
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("category", "custom")

      const res = await fetch("/api/sounds", {
        method: "POST",
        body: formData,
      })

      if (res.ok) {
        loadSounds()
      } else {
        const data = await res.json()
        alert(data.error || "Failed to upload sound")
      }
    } catch (error) {
      alert("Failed to upload sound")
    } finally {
      setUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  async function generateTTS() {
    if (!ttsText || !selectedVoice || !ttsFilename) {
      alert("Please fill in all fields")
      return
    }

    setGenerating(true)
    try {
      const res = await fetch("/api/elevenlabs/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: ttsText,
          voiceId: selectedVoice,
          filename: ttsFilename,
          category: "custom",
        }),
      })

      if (res.ok) {
        const data = await res.json()
        alert(`Sound generated successfully: ${data.filename}`)
        setTtsText("")
        setTtsFilename("")
        loadSounds()
      } else {
        const data = await res.json()
        alert(data.error || "Failed to generate speech")
      }
    } catch (error) {
      alert("Failed to generate speech")
    } finally {
      setGenerating(false)
    }
  }

  async function transcribeSound(sound: SoundFile) {
    setTranscriptionSound(sound)
    setTranscriptionResult(null)
    setTranscribing(true)

    try {
      const res = await fetch("/api/assemblyai/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ soundPath: sound.path }),
      })

      if (res.ok) {
        const data = await res.json()
        setTranscriptionResult({
          text: data.text,
          confidence: data.confidence,
          duration: data.duration,
        })
      } else {
        const data = await res.json()
        alert(data.error || "Transcription failed")
        setTranscriptionSound(null)
      }
    } catch (error) {
      alert("Transcription failed")
      setTranscriptionSound(null)
    } finally {
      setTranscribing(false)
    }
  }

  async function regenerateWithSTS() {
    if (!stsSource || !selectedVoice) {
      alert("Please select a source sound and voice")
      return
    }

    setGenerating(true)
    try {
      const res = await fetch("/api/elevenlabs/sts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourcePath: stsSource.path,
          voiceId: selectedVoice,
          replaceOriginal: stsSource.isCustom,
        }),
      })

      if (res.ok) {
        const data = await res.json()
        alert(`Sound regenerated successfully: ${data.path}`)
        setStsSource(null)
        setStsMode(false)
        loadSounds()
      } else {
        const data = await res.json()
        alert(data.error || "Failed to regenerate sound")
      }
    } catch (error) {
      alert("Failed to regenerate sound")
    } finally {
      setGenerating(false)
    }
  }

  // Group sounds by category
  const groupedSounds: Record<string, SoundFile[]> = {}
  const filteredSounds = sounds.filter(s => 
    !search || s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.path.toLowerCase().includes(search.toLowerCase())
  )
  
  for (const sound of filteredSounds) {
    const cat = sound.category || "other"
    if (!groupedSounds[cat]) {
      groupedSounds[cat] = []
    }
    groupedSounds[cat].push(sound)
  }

  function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  function toggleCategory(cat: string) {
    const newExpanded = new Set(expandedCategories)
    if (newExpanded.has(cat)) {
      newExpanded.delete(cat)
    } else {
      newExpanded.add(cat)
    }
    setExpandedCategories(newExpanded)
  }

  if (!isSuperadmin) {
    return (
      <div className="p-8">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-8 text-center">
          <p className="text-red-700 dark:text-red-400">Access denied. Superadmin only.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
            <Volume2 className="h-7 w-7 text-blue-600" />
            System Sounds
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Manage FreeSWITCH audio files and generate new sounds with AI
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={loadSounds} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".wav,.mp3,.ogg"
            onChange={handleUpload}
            className="hidden"
          />
          <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
            <Upload className="h-4 w-4 mr-2" />
            {uploading ? "Uploading..." : "Upload Sound"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* AI Generation Panel */}
        <div className="lg:col-span-1 space-y-6">
          {/* Text to Speech */}
          <div className="bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20 rounded-xl border border-violet-200 dark:border-violet-800 p-6">
            <h2 className="text-lg font-semibold text-violet-900 dark:text-violet-100 flex items-center gap-2 mb-4">
              <Sparkles className="h-5 w-5" />
              AI Text-to-Speech
            </h2>
            <p className="text-sm text-violet-700 dark:text-violet-300 mb-4">
              Generate professional audio using ElevenLabs AI voices
            </p>

            <div className="space-y-4">
              <div>
                <Label htmlFor="voice" className="text-violet-900 dark:text-violet-100">Voice</Label>
                <select
                  id="voice"
                  value={selectedVoice}
                  onChange={(e) => setSelectedVoice(e.target.value)}
                  className="w-full h-9 rounded-md border border-violet-300 dark:border-violet-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
                >
                  {voices.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.name} ({voice.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="ttsText" className="text-violet-900 dark:text-violet-100">Text</Label>
                <textarea
                  id="ttsText"
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  placeholder="Enter the text to convert to speech..."
                  className="w-full h-24 rounded-md border border-violet-300 dark:border-violet-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm resize-none"
                />
              </div>

              <div>
                <Label htmlFor="ttsFilename" className="text-violet-900 dark:text-violet-100">Filename</Label>
                <Input
                  id="ttsFilename"
                  value={ttsFilename}
                  onChange={(e) => setTtsFilename(e.target.value)}
                  placeholder="my_greeting"
                  className="border-violet-300 dark:border-violet-700"
                />
                <p className="text-xs text-violet-600 dark:text-violet-400 mt-1">.wav extension added automatically</p>
              </div>

              <Button 
                onClick={generateTTS} 
                disabled={generating || !ttsText || !ttsFilename}
                className="w-full bg-violet-600 hover:bg-violet-700"
              >
                {generating ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4 mr-2" />
                    Generate Sound
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Speech to Speech */}
          {stsMode && stsSource && (
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-xl border border-amber-200 dark:border-amber-800 p-6">
              <h2 className="text-lg font-semibold text-amber-900 dark:text-amber-100 flex items-center gap-2 mb-4">
                <Mic className="h-5 w-5" />
                Re-record with AI Voice
              </h2>
              <p className="text-sm text-amber-700 dark:text-amber-300 mb-4">
                Convert existing sound to a new AI voice
              </p>

              <div className="space-y-4">
                <div className="p-3 bg-white dark:bg-slate-800 rounded-lg">
                  <p className="text-xs text-amber-600 dark:text-amber-400 mb-1">Source:</p>
                  <p className="font-medium text-amber-900 dark:text-amber-100 text-sm truncate">
                    {stsSource.name}
                  </p>
                </div>

                <div>
                  <Label className="text-amber-900 dark:text-amber-100">Target Voice</Label>
                  <select
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    className="w-full h-9 rounded-md border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
                  >
                    {voices.map((voice) => (
                      <option key={voice.id} value={voice.id}>
                        {voice.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => { setStsMode(false); setStsSource(null) }}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={regenerateWithSTS}
                    disabled={generating}
                    className="flex-1 bg-amber-600 hover:bg-amber-700"
                  >
                    {generating ? "Processing..." : "Re-record"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sounds List */}
        <div className="lg:col-span-2">
          {/* Search */}
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search sounds..."
                className="pl-10"
              />
            </div>
          </div>

          {/* Sounds by Category */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {loading ? (
              <div className="p-12 text-center">
                <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto"></div>
                <p className="text-slate-500 mt-4">Loading sounds...</p>
              </div>
            ) : Object.keys(groupedSounds).length === 0 ? (
              <div className="p-12 text-center">
                <FileAudio className="h-16 w-16 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500">No sounds found</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-700">
                {Object.entries(groupedSounds).map(([category, catSounds]) => (
                  <div key={category}>
                    <button
                      onClick={() => toggleCategory(category)}
                      className="w-full px-4 py-3 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <div className="flex items-center gap-2">
                        {expandedCategories.has(category) ? (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        )}
                        <FolderOpen className="h-4 w-4 text-amber-500" />
                        <span className="font-medium text-slate-900 dark:text-white capitalize">
                          {category}
                        </span>
                        <span className="text-xs text-slate-500 ml-2">
                          ({catSounds.length} files)
                        </span>
                      </div>
                    </button>

                    {expandedCategories.has(category) && (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {catSounds.map((sound) => (
                          <div
                            key={sound.path}
                            className="px-4 py-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30"
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <button
                                onClick={() => playSound(sound.path)}
                                className={`p-2 rounded-lg ${
                                  playingPath === sound.path
                                    ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30"
                                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                                }`}
                              >
                                {playingPath === sound.path ? (
                                  <Pause className="h-4 w-4" />
                                ) : (
                                  <Play className="h-4 w-4" />
                                )}
                              </button>
                              <div className="min-w-0 flex-1">
                                <p className="font-medium text-slate-900 dark:text-white text-sm truncate">
                                  {sound.name}
                                </p>
                                <p className="text-xs text-slate-500 truncate">
                                  {sound.path}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 ml-4">
                              <span className="text-xs text-slate-400">
                                {formatSize(sound.size)}
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-cyan-600 hover:text-cyan-700 hover:bg-cyan-50 dark:hover:bg-cyan-900/20"
                                onClick={() => transcribeSound(sound)}
                                title="Transcribe audio"
                              >
                                <FileText className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-violet-600 hover:text-violet-700 hover:bg-violet-50 dark:hover:bg-violet-900/20"
                                onClick={() => { setStsSource(sound); setStsMode(true) }}
                                title="Re-record with AI"
                              >
                                <Mic className="h-4 w-4" />
                              </Button>
                              {sound.isCustom && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                                  onClick={() => deleteSound(sound.path)}
                                  title="Delete"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transcription Modal */}
      {transcriptionSound && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="h-5 w-5 text-cyan-600" />
                Transcription
              </h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => { setTranscriptionSound(null); setTranscriptionResult(null) }}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg mb-4">
              <p className="text-xs text-slate-500 mb-1">File:</p>
              <p className="font-medium text-slate-900 dark:text-white text-sm truncate">
                {transcriptionSound.name}
              </p>
              <p className="text-xs text-slate-500 mt-1">{transcriptionSound.path}</p>
            </div>

            {transcribing ? (
              <div className="text-center py-8">
                <div className="animate-spin h-8 w-8 border-4 border-cyan-600 border-t-transparent rounded-full mx-auto"></div>
                <p className="text-slate-500 mt-4">Transcribing audio...</p>
                <p className="text-xs text-slate-400 mt-2">This may take a moment</p>
              </div>
            ) : transcriptionResult ? (
              <div className="space-y-4">
                <div>
                  <Label className="text-slate-700 dark:text-slate-300">Transcript</Label>
                  <div className="mt-2 p-4 bg-cyan-50 dark:bg-cyan-900/20 rounded-lg border border-cyan-200 dark:border-cyan-800">
                    <p className="text-slate-900 dark:text-white whitespace-pre-wrap">
                      {transcriptionResult.text || "(No speech detected)"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <p className="text-xs text-slate-500">Confidence</p>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {transcriptionResult.confidence 
                        ? `${(transcriptionResult.confidence * 100).toFixed(1)}%`
                        : "N/A"
                      }
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <p className="text-xs text-slate-500">Duration</p>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {transcriptionResult.duration 
                        ? `${transcriptionResult.duration.toFixed(1)}s`
                        : "N/A"
                      }
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      navigator.clipboard.writeText(transcriptionResult.text || "")
                    }}
                  >
                    Copy Text
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={() => { setTranscriptionSound(null); setTranscriptionResult(null) }}
                  >
                    Close
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-slate-500">Ready to transcribe</p>
                <Button
                  className="mt-4"
                  onClick={() => transcribeSound(transcriptionSound)}
                >
                  Start Transcription
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

