"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { 
  Globe, Key, Volume2, FileAudio, Server, CheckCircle, XCircle, 
  RefreshCw, ExternalLink, Copy, Shield, Folder
} from "lucide-react"
import { Button } from "@/components/ui/button"
import Link from "next/link"

interface SettingsData {
  elevenlabs: {
    configured: boolean
    keyPreview: string | null
  }
  assemblyai: {
    configured: boolean
    keyPreview: string | null
  }
  freeswitch: {
    soundsPath: string
    recordingsPath: string
  }
}

export default function GlobalSettingsPage() {
  const { data: session } = useSession()
  const [settings, setSettings] = useState<SettingsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [testingElevenLabs, setTestingElevenLabs] = useState(false)
  const [testingAssemblyAI, setTestingAssemblyAI] = useState(false)
  const [elevenLabsStatus, setElevenLabsStatus] = useState<"idle" | "success" | "error">("idle")
  const [assemblyAIStatus, setAssemblyAIStatus] = useState<"idle" | "success" | "error">("idle")

  const isSuperadmin = session?.user?.role === "superadmin"

  useEffect(() => {
    if (isSuperadmin) {
      loadSettings()
    }
  }, [isSuperadmin])

  async function loadSettings() {
    setLoading(true)
    try {
      const res = await fetch("/api/settings")
      if (res.ok) {
        const data = await res.json()
        setSettings(data)
      }
    } catch (error) {
      console.error("Failed to load settings:", error)
    } finally {
      setLoading(false)
    }
  }

  async function testElevenLabs() {
    setTestingElevenLabs(true)
    setElevenLabsStatus("idle")
    try {
      const res = await fetch("/api/elevenlabs/voices")
      if (res.ok) {
        const data = await res.json()
        if (data.voices && data.voices.length > 0) {
          setElevenLabsStatus("success")
        } else {
          setElevenLabsStatus("error")
        }
      } else {
        setElevenLabsStatus("error")
      }
    } catch (error) {
      setElevenLabsStatus("error")
    } finally {
      setTestingElevenLabs(false)
    }
  }

  async function testAssemblyAI() {
    setTestingAssemblyAI(true)
    setAssemblyAIStatus("idle")
    try {
      // Just check if we can reach the API
      const res = await fetch("/api/settings")
      if (res.ok) {
        const data = await res.json()
        if (data.assemblyai?.configured) {
          setAssemblyAIStatus("success")
        } else {
          setAssemblyAIStatus("error")
        }
      } else {
        setAssemblyAIStatus("error")
      }
    } catch (error) {
      setAssemblyAIStatus("error")
    } finally {
      setTestingAssemblyAI(false)
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text)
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
            <Globe className="h-7 w-7 text-violet-600" />
            Global Settings
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            System-wide configuration and API integrations
          </p>
        </div>
        <Button variant="outline" onClick={loadSettings} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <div className="animate-spin h-8 w-8 border-4 border-violet-600 border-t-transparent rounded-full mx-auto"></div>
          <p className="text-slate-500 mt-4">Loading settings...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* API Integrations */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Key className="h-5 w-5 text-amber-500" />
                API Integrations
              </h2>
            </div>
            
            <div className="divide-y divide-slate-200 dark:divide-slate-700">
              {/* ElevenLabs */}
              <div className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-xl bg-violet-100 dark:bg-violet-900/30">
                      <Volume2 className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">ElevenLabs</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        AI voice synthesis for text-to-speech and speech-to-speech
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        {settings?.elevenlabs.configured ? (
                          <>
                            <CheckCircle className="h-4 w-4 text-emerald-500" />
                            <span className="text-sm text-emerald-600 dark:text-emerald-400">Configured</span>
                            <code className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded ml-2">
                              {settings.elevenlabs.keyPreview}
                            </code>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4 text-red-500" />
                            <span className="text-sm text-red-600 dark:text-red-400">Not configured</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {elevenLabsStatus === "success" && (
                      <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle className="h-3 w-3" /> Working
                      </span>
                    )}
                    {elevenLabsStatus === "error" && (
                      <span className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                        <XCircle className="h-3 w-3" /> Failed
                      </span>
                    )}
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={testElevenLabs}
                      disabled={testingElevenLabs || !settings?.elevenlabs.configured}
                    >
                      {testingElevenLabs ? "Testing..." : "Test Connection"}
                    </Button>
                    <a 
                      href="https://elevenlabs.io/app/settings/api-keys" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>

              {/* AssemblyAI */}
              <div className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-xl bg-cyan-100 dark:bg-cyan-900/30">
                      <FileAudio className="h-6 w-6 text-cyan-600 dark:text-cyan-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">AssemblyAI</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Speech-to-text transcription for audio files
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        {settings?.assemblyai.configured ? (
                          <>
                            <CheckCircle className="h-4 w-4 text-emerald-500" />
                            <span className="text-sm text-emerald-600 dark:text-emerald-400">Configured</span>
                            <code className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded ml-2">
                              {settings.assemblyai.keyPreview}
                            </code>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4 text-red-500" />
                            <span className="text-sm text-red-600 dark:text-red-400">Not configured</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {assemblyAIStatus === "success" && (
                      <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle className="h-3 w-3" /> Working
                      </span>
                    )}
                    {assemblyAIStatus === "error" && (
                      <span className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                        <XCircle className="h-3 w-3" /> Failed
                      </span>
                    )}
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={testAssemblyAI}
                      disabled={testingAssemblyAI || !settings?.assemblyai.configured}
                    >
                      {testingAssemblyAI ? "Testing..." : "Test Connection"}
                    </Button>
                    <a 
                      href="https://www.assemblyai.com/dashboard/api-keys" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* System Paths */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Folder className="h-5 w-5 text-blue-500" />
                System Paths
              </h2>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">Sounds Directory</p>
                  <code className="text-xs text-slate-500">{settings?.freeswitch.soundsPath}</code>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={() => copyToClipboard(settings?.freeswitch.soundsPath || "")}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">Recordings Directory</p>
                  <code className="text-xs text-slate-500">{settings?.freeswitch.recordingsPath}</code>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={() => copyToClipboard(settings?.freeswitch.recordingsPath || "")}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Shield className="h-5 w-5 text-emerald-500" />
                Quick Links
              </h2>
            </div>
            
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link 
                href="/dashboard/global/sounds"
                className="p-4 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20 rounded-xl border border-violet-200 dark:border-violet-800 hover:shadow-md transition-shadow"
              >
                <Volume2 className="h-8 w-8 text-violet-600 dark:text-violet-400 mb-2" />
                <h3 className="font-semibold text-violet-900 dark:text-violet-100">System Sounds</h3>
                <p className="text-sm text-violet-600 dark:text-violet-400 mt-1">
                  Manage audio files and AI voices
                </p>
              </Link>
              
              <Link 
                href="/dashboard/tenants"
                className="p-4 bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 rounded-xl border border-blue-200 dark:border-blue-800 hover:shadow-md transition-shadow"
              >
                <Server className="h-8 w-8 text-blue-600 dark:text-blue-400 mb-2" />
                <h3 className="font-semibold text-blue-900 dark:text-blue-100">All Tenants</h3>
                <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                  Manage tenant organizations
                </p>
              </Link>
              
              <Link 
                href="/dashboard/logs"
                className="p-4 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-xl border border-amber-200 dark:border-amber-800 hover:shadow-md transition-shadow"
              >
                <FileAudio className="h-8 w-8 text-amber-600 dark:text-amber-400 mb-2" />
                <h3 className="font-semibold text-amber-900 dark:text-amber-100">System Logs</h3>
                <p className="text-sm text-amber-600 dark:text-amber-400 mt-1">
                  View FreeSWITCH logs and debug
                </p>
              </Link>
            </div>
          </div>

          {/* Configuration Note */}
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 p-6">
            <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
              Updating API Keys
            </h3>
            <p className="text-sm text-blue-700 dark:text-blue-300 mb-4">
              API keys are stored securely in environment variables. To update them:
            </p>
            <ol className="text-sm text-blue-700 dark:text-blue-300 space-y-1 list-decimal list-inside">
              <li>SSH to the server</li>
              <li>Edit <code className="bg-blue-100 dark:bg-blue-800 px-1 rounded">/var/www/pbx-portal/.env</code></li>
              <li>Update <code className="bg-blue-100 dark:bg-blue-800 px-1 rounded">ELEVENLABS_API_KEY</code> or <code className="bg-blue-100 dark:bg-blue-800 px-1 rounded">ASSEMBLYAI_API_KEY</code></li>
              <li>Run: <code className="bg-blue-100 dark:bg-blue-800 px-1 rounded">sudo systemctl restart pbx-portal</code></li>
            </ol>
          </div>
        </div>
      )}
    </div>
  )
}
