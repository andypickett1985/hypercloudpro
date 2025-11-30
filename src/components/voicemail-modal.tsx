"use client"

import { useState } from "react"
import { X, Voicemail, Mail, Key, Trash2, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface VoicemailSettings {
  voicemailEnabled: boolean
  voicemailPin: string | null
  voicemailEmail: string | null
  voicemailAttach: boolean
  voicemailDelete: boolean
  voicemailGreeting: string | null
}

interface Extension {
  id: string
  extensionNumber: string
  callerIdName: string | null
  voicemailEnabled: boolean
  voicemailPin: string | null
  voicemailEmail: string | null
  voicemailAttach: boolean
  voicemailDelete: boolean
  voicemailGreeting: string | null
}

interface Props {
  extension: Extension
  onClose: () => void
  onSave: (id: string, settings: VoicemailSettings) => Promise<void>
}

export function VoicemailModal({ extension, onClose, onSave }: Props) {
  const [settings, setSettings] = useState<VoicemailSettings>({
    voicemailEnabled: extension.voicemailEnabled,
    voicemailPin: extension.voicemailPin || "",
    voicemailEmail: extension.voicemailEmail || "",
    voicemailAttach: extension.voicemailAttach,
    voicemailDelete: extension.voicemailDelete,
    voicemailGreeting: extension.voicemailGreeting || "standard",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      await onSave(extension.id, settings)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings")
    } finally {
      setLoading(false)
    }
  }

  function generatePin() {
    const pin = Math.floor(1000 + Math.random() * 9000).toString()
    setSettings({ ...settings, voicemailPin: pin })
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-slate-900 rounded-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className="bg-violet-100 dark:bg-violet-900/30 p-2 rounded-lg">
              <Voicemail className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Voicemail Settings
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Extension {extension.extensionNumber} - {extension.callerIdName || "No Name"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-6">
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* Enable/Disable Toggle */}
          <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
            <div>
              <p className="font-medium text-slate-900 dark:text-white">
                Enable Voicemail
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Allow callers to leave voicemail messages
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettings({ ...settings, voicemailEnabled: !settings.voicemailEnabled })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.voicemailEnabled ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.voicemailEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {settings.voicemailEnabled && (
            <>
              {/* PIN */}
              <div>
                <Label htmlFor="pin" className="flex items-center gap-2">
                  <Key className="h-4 w-4" />
                  Voicemail PIN
                </Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    id="pin"
                    type="text"
                    value={settings.voicemailPin || ""}
                    onChange={(e) => setSettings({ ...settings, voicemailPin: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                    placeholder="4-6 digit PIN"
                    maxLength={6}
                  />
                  <Button type="button" variant="outline" onClick={generatePin}>
                    Generate
                  </Button>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  PIN required to access voicemail from the phone
                </p>
              </div>

              {/* Email */}
              <div>
                <Label htmlFor="email" className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Email Notification
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={settings.voicemailEmail || ""}
                  onChange={(e) => setSettings({ ...settings, voicemailEmail: e.target.value })}
                  placeholder="user@example.com"
                  className="mt-1"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Receive email notifications for new voicemails
                </p>
              </div>

              {/* Greeting Type */}
              <div>
                <Label className="flex items-center gap-2">
                  <Volume2 className="h-4 w-4" />
                  Greeting Type
                </Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {[
                    { value: "standard", label: "Standard", desc: "System default greeting" },
                    { value: "name", label: "Name Only", desc: "Says extension name" },
                    { value: "unavailable", label: "Unavailable", desc: "Not available message" },
                    { value: "busy", label: "Busy", desc: "On another call message" },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setSettings({ ...settings, voicemailGreeting: option.value })}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        settings.voicemailGreeting === option.value
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                          : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      <p className={`text-sm font-medium ${
                        settings.voicemailGreeting === option.value
                          ? "text-blue-700 dark:text-blue-300"
                          : "text-slate-900 dark:text-white"
                      }`}>
                        {option.label}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {option.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Email Options */}
              <div className="space-y-3">
                <Label>Email Options</Label>
                
                <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.voicemailAttach}
                    onChange={(e) => setSettings({ ...settings, voicemailAttach: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      Attach audio file
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Include the voicemail recording as an attachment
                    </p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.voicemailDelete}
                    onChange={(e) => setSettings({ ...settings, voicemailDelete: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div className="flex items-center gap-2">
                    <Trash2 className="h-4 w-4 text-amber-500" />
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        Delete after email
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Remove voicemail from server after sending email
                      </p>
                    </div>
                  </div>
                </label>
              </div>
            </>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

