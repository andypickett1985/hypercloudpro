"use client"

import { useState, useEffect } from "react"
import {
  PhoneOff,
  PhoneForwarded,
  Clock,
  WifiOff,
  User,
  Phone,
  X,
  Save,
  AlertCircle,
  CheckCircle,
} from "lucide-react"

interface Extension {
  id: string
  extensionNumber: string
  name: string | null
  callerIdNumber: string | null
  dndEnabled: boolean
  forwardBusyEnabled: boolean
  forwardBusyNumber: string | null
  forwardNoAnswerEnabled: boolean
  forwardNoAnswerNumber: string | null
  forwardNoAnswerTimeout: number
  forwardNotRegisteredEnabled: boolean
  forwardNotRegisteredNumber: string | null
  forwardCallerIdMode: string
}

interface CallRoutingModalProps {
  extension: Extension
  isOpen: boolean
  onClose: () => void
  onSave: () => void
}

export function CallRoutingModal({
  extension,
  isOpen,
  onClose,
  onSave,
}: CallRoutingModalProps) {
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  
  // Form state
  const [dndEnabled, setDndEnabled] = useState(false)
  const [forwardBusyEnabled, setForwardBusyEnabled] = useState(false)
  const [forwardBusyNumber, setForwardBusyNumber] = useState("")
  const [forwardNoAnswerEnabled, setForwardNoAnswerEnabled] = useState(false)
  const [forwardNoAnswerNumber, setForwardNoAnswerNumber] = useState("")
  const [forwardNoAnswerTimeout, setForwardNoAnswerTimeout] = useState(30)
  const [forwardNotRegisteredEnabled, setForwardNotRegisteredEnabled] = useState(false)
  const [forwardNotRegisteredNumber, setForwardNotRegisteredNumber] = useState("")
  const [forwardCallerIdMode, setForwardCallerIdMode] = useState("original")

  // Reset form when extension changes
  useEffect(() => {
    if (extension) {
      setDndEnabled(extension.dndEnabled || false)
      setForwardBusyEnabled(extension.forwardBusyEnabled || false)
      setForwardBusyNumber(extension.forwardBusyNumber || "")
      setForwardNoAnswerEnabled(extension.forwardNoAnswerEnabled || false)
      setForwardNoAnswerNumber(extension.forwardNoAnswerNumber || "")
      setForwardNoAnswerTimeout(extension.forwardNoAnswerTimeout || 30)
      setForwardNotRegisteredEnabled(extension.forwardNotRegisteredEnabled || false)
      setForwardNotRegisteredNumber(extension.forwardNotRegisteredNumber || "")
      setForwardCallerIdMode(extension.forwardCallerIdMode || "original")
    }
  }, [extension])

  if (!isOpen) return null

  const handleSave = async () => {
    setSaving(true)
    setMessage(null)

    try {
      const res = await fetch(`/api/extensions/${extension.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dndEnabled,
          forwardBusyEnabled,
          forwardBusyNumber: forwardBusyNumber || null,
          forwardNoAnswerEnabled,
          forwardNoAnswerNumber: forwardNoAnswerNumber || null,
          forwardNoAnswerTimeout,
          forwardNotRegisteredEnabled,
          forwardNotRegisteredNumber: forwardNotRegisteredNumber || null,
          forwardCallerIdMode,
        }),
      })

      if (!res.ok) {
        throw new Error("Failed to save call routing settings")
      }

      setMessage({ type: "success", text: "Call routing settings saved successfully" })
      setTimeout(() => {
        onSave()
        onClose()
      }, 1000)
    } catch (error) {
      console.error("Error saving call routing:", error)
      setMessage({ type: "error", text: "Failed to save settings" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-slate-900 rounded-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <PhoneForwarded className="h-5 w-5 text-blue-600" />
              Call Routing Settings
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Extension {extension.extensionNumber}
              {extension.name && ` - ${extension.name}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
          >
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Message */}
          {message && (
            <div className={`p-3 rounded-lg flex items-center gap-2 text-sm ${
              message.type === "success"
                ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300"
                : "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300"
            }`}>
              {message.type === "success" ? (
                <CheckCircle className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              {message.text}
            </div>
          )}

          {/* Do Not Disturb */}
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                  <PhoneOff className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white">
                    Do Not Disturb
                  </h3>
                  <p className="text-sm text-slate-500">
                    Reject all incoming calls
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDndEnabled(!dndEnabled)}
                className={`w-12 h-7 rounded-full transition-colors ${
                  dndEnabled ? "bg-red-600" : "bg-slate-300 dark:bg-slate-600"
                }`}
              >
                <div className={`w-5 h-5 bg-white rounded-full transition-transform mx-1 ${
                  dndEnabled ? "translate-x-5" : ""
                }`} />
              </button>
            </div>
          </div>

          {/* Forward on Busy */}
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
                  <Phone className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white">
                    Forward on Busy
                  </h3>
                  <p className="text-sm text-slate-500">
                    Forward calls when extension is busy
                  </p>
                </div>
              </div>
              <button
                onClick={() => setForwardBusyEnabled(!forwardBusyEnabled)}
                className={`w-12 h-7 rounded-full transition-colors ${
                  forwardBusyEnabled ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600"
                }`}
              >
                <div className={`w-5 h-5 bg-white rounded-full transition-transform mx-1 ${
                  forwardBusyEnabled ? "translate-x-5" : ""
                }`} />
              </button>
            </div>
            {forwardBusyEnabled && (
              <input
                type="text"
                value={forwardBusyNumber}
                onChange={(e) => setForwardBusyNumber(e.target.value)}
                placeholder="Forward to number (e.g., 07123456789)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            )}
          </div>

          {/* Forward on No Answer */}
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                  <Clock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white">
                    Forward on No Answer
                  </h3>
                  <p className="text-sm text-slate-500">
                    Forward calls after timeout
                  </p>
                </div>
              </div>
              <button
                onClick={() => setForwardNoAnswerEnabled(!forwardNoAnswerEnabled)}
                className={`w-12 h-7 rounded-full transition-colors ${
                  forwardNoAnswerEnabled ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600"
                }`}
              >
                <div className={`w-5 h-5 bg-white rounded-full transition-transform mx-1 ${
                  forwardNoAnswerEnabled ? "translate-x-5" : ""
                }`} />
              </button>
            </div>
            {forwardNoAnswerEnabled && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={forwardNoAnswerNumber}
                  onChange={(e) => setForwardNoAnswerNumber(e.target.value)}
                  placeholder="Forward to number (e.g., 07123456789)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
                <div className="flex items-center gap-3">
                  <label className="text-sm text-slate-600 dark:text-slate-400">
                    Timeout (seconds):
                  </label>
                  <select
                    value={forwardNoAnswerTimeout}
                    onChange={(e) => setForwardNoAnswerTimeout(parseInt(e.target.value))}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                  >
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={20}>20</option>
                    <option value={25}>25</option>
                    <option value={30}>30</option>
                    <option value={45}>45</option>
                    <option value={60}>60</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Forward on Not Registered */}
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                  <WifiOff className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white">
                    Forward on Not Registered
                  </h3>
                  <p className="text-sm text-slate-500">
                    Forward when phone is offline
                  </p>
                </div>
              </div>
              <button
                onClick={() => setForwardNotRegisteredEnabled(!forwardNotRegisteredEnabled)}
                className={`w-12 h-7 rounded-full transition-colors ${
                  forwardNotRegisteredEnabled ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600"
                }`}
              >
                <div className={`w-5 h-5 bg-white rounded-full transition-transform mx-1 ${
                  forwardNotRegisteredEnabled ? "translate-x-5" : ""
                }`} />
              </button>
            </div>
            {forwardNotRegisteredEnabled && (
              <input
                type="text"
                value={forwardNotRegisteredNumber}
                onChange={(e) => setForwardNotRegisteredNumber(e.target.value)}
                placeholder="Forward to number (e.g., 07123456789)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            )}
          </div>

          {/* Caller ID Mode */}
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <User className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h3 className="font-medium text-slate-900 dark:text-white">
                  Forwarded Call Caller ID
                </h3>
                <p className="text-sm text-slate-500">
                  What caller ID to show on forwarded calls
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setForwardCallerIdMode("original")}
                className={`p-3 rounded-lg border-2 text-left transition-colors ${
                  forwardCallerIdMode === "original"
                    ? "border-blue-600 bg-blue-50 dark:bg-blue-900/20"
                    : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                <p className="font-medium text-slate-900 dark:text-white text-sm">
                  Original Caller
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Show the original caller&apos;s number
                </p>
              </button>
              <button
                onClick={() => setForwardCallerIdMode("extension")}
                className={`p-3 rounded-lg border-2 text-left transition-colors ${
                  forwardCallerIdMode === "extension"
                    ? "border-blue-600 bg-blue-50 dark:bg-blue-900/20"
                    : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                <p className="font-medium text-slate-900 dark:text-white text-sm">
                  Extension ID
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Show {extension.callerIdNumber || extension.extensionNumber}
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 px-6 py-4 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>
    </div>
  )
}


