"use client"

import { memo, useEffect, useState } from "react"
import { Node } from "reactflow"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import type { FlowNodeData } from "./nodes"

interface NodeSettingsPanelProps {
  node: Node<FlowNodeData> | null
  onClose: () => void
  onUpdate: (nodeId: string, data: Partial<FlowNodeData>) => void
  extensions?: { id: string; extensionNumber: string; name?: string }[]
  callGroups?: { id: string; name: string; extension: string }[]
  ivrMenus?: { id: string; name: string; extension: string }[]
  timeConditions?: { id: string; name: string }[]
  phoneNumbers?: { id: string; number: string; name?: string }[]
}

function NodeSettingsPanel({
  node,
  onClose,
  onUpdate,
  extensions = [],
  callGroups = [],
  ivrMenus = [],
  timeConditions = [],
  phoneNumbers = [],
}: NodeSettingsPanelProps) {
  const [localData, setLocalData] = useState<Partial<FlowNodeData>>({})

  useEffect(() => {
    if (node) {
      setLocalData(node.data)
    }
  }, [node])

  if (!node) return null

  const handleChange = (key: string, value: any) => {
    setLocalData((prev) => ({ ...prev, [key]: value }))
    onUpdate(node.id, { [key]: value })
  }

  const renderSettings = () => {
    switch (node.type) {
      case "inbound-number":
        return (
          <div className="space-y-4">
            <div>
              <Label>Phone Number</Label>
              <Select
                value={(localData as any).phoneNumberId || ""}
                onValueChange={(value) => {
                  const pn = phoneNumbers.find((p) => p.id === value)
                  handleChange("phoneNumberId", value)
                  handleChange("phoneNumber", pn?.number)
                  handleChange("name", pn?.name)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select phone number" />
                </SelectTrigger>
                <SelectContent>
                  {phoneNumbers.map((pn) => (
                    <SelectItem key={pn.id} value={pn.id}>
                      {pn.number} {pn.name && `(${pn.name})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )

      case "extension":
        return (
          <div className="space-y-4">
            <div>
              <Label>Extension</Label>
              <Select
                value={(localData as any).extensionId || ""}
                onValueChange={(value) => {
                  const ext = extensions.find((e) => e.id === value)
                  handleChange("extensionId", value)
                  handleChange("extensionNumber", ext?.extensionNumber)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select extension" />
                </SelectTrigger>
                <SelectContent>
                  {extensions.map((ext) => (
                    <SelectItem key={ext.id} value={ext.id}>
                      {ext.extensionNumber} {ext.name && `- ${ext.name}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ring Timeout (seconds)</Label>
              <Input
                type="number"
                value={(localData as any).timeout || 30}
                onChange={(e) => handleChange("timeout", parseInt(e.target.value))}
                min={5}
                max={120}
              />
            </div>
          </div>
        )

      case "call-group":
        return (
          <div className="space-y-4">
            <div>
              <Label>Call Group</Label>
              <Select
                value={(localData as any).callGroupId || ""}
                onValueChange={(value) => {
                  const cg = callGroups.find((c) => c.id === value)
                  handleChange("callGroupId", value)
                  handleChange("callGroupName", cg?.name)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select call group" />
                </SelectTrigger>
                <SelectContent>
                  {callGroups.map((cg) => (
                    <SelectItem key={cg.id} value={cg.id}>
                      {cg.name} ({cg.extension})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )

      case "ivr-menu":
        return (
          <div className="space-y-4">
            <div>
              <Label>IVR Menu</Label>
              <Select
                value={(localData as any).ivrMenuId || ""}
                onValueChange={(value) => {
                  const ivr = ivrMenus.find((i) => i.id === value)
                  handleChange("ivrMenuId", value)
                  handleChange("ivrMenuName", ivr?.name)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select IVR menu" />
                </SelectTrigger>
                <SelectContent>
                  {ivrMenus.map((ivr) => (
                    <SelectItem key={ivr.id} value={ivr.id}>
                      {ivr.name} ({ivr.extension})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )

      case "time-condition":
        return (
          <div className="space-y-4">
            <div>
              <Label>Time Condition</Label>
              <Select
                value={(localData as any).timeConditionId || ""}
                onValueChange={(value) => {
                  const tc = timeConditions.find((t) => t.id === value)
                  handleChange("timeConditionId", value)
                  handleChange("timeConditionName", tc?.name)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select time condition" />
                </SelectTrigger>
                <SelectContent>
                  {timeConditions.map((tc) => (
                    <SelectItem key={tc.id} value={tc.id}>
                      {tc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )

      case "voicemail":
        return (
          <div className="space-y-4">
            <div>
              <Label>Extension Voicemail</Label>
              <Select
                value={(localData as any).extensionNumber || ""}
                onValueChange={(value) => handleChange("extensionNumber", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select extension" />
                </SelectTrigger>
                <SelectContent>
                  {extensions.map((ext) => (
                    <SelectItem key={ext.id} value={ext.extensionNumber}>
                      {ext.extensionNumber} {ext.name && `- ${ext.name}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )

      case "external-number":
        return (
          <div className="space-y-4">
            <div>
              <Label>Phone Number</Label>
              <Input
                value={(localData as any).number || ""}
                onChange={(e) => handleChange("number", e.target.value)}
                placeholder="e.g., +441234567890"
              />
            </div>
          </div>
        )

      case "play-audio":
        return (
          <div className="space-y-4">
            <div>
              <Label>Audio Type</Label>
              <Select
                value={(localData as any).audioType || "tts"}
                onValueChange={(value) => handleChange("audioType", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tts">Text-to-Speech</SelectItem>
                  <SelectItem value="file">Audio File</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(localData as any).audioType === "tts" && (
              <div>
                <Label>Text to Speak</Label>
                <Textarea
                  value={(localData as any).text || ""}
                  onChange={(e) => handleChange("text", e.target.value)}
                  placeholder="Enter the message to speak..."
                  rows={3}
                />
              </div>
            )}
            {(localData as any).audioType === "file" && (
              <div>
                <Label>File Path</Label>
                <Input
                  value={(localData as any).filePath || ""}
                  onChange={(e) => handleChange("filePath", e.target.value)}
                  placeholder="/path/to/audio.wav"
                />
              </div>
            )}
          </div>
        )

      case "webhook":
        return (
          <div className="space-y-4">
            <div>
              <Label>URL</Label>
              <Input
                value={(localData as any).url || ""}
                onChange={(e) => handleChange("url", e.target.value)}
                placeholder="https://api.example.com/webhook"
              />
            </div>
            <div>
              <Label>Method</Label>
              <Select
                value={(localData as any).method || "POST"}
                onValueChange={(value) => handleChange("method", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GET">GET</SelectItem>
                  <SelectItem value="POST">POST</SelectItem>
                  <SelectItem value="PUT">PUT</SelectItem>
                  <SelectItem value="DELETE">DELETE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Store Response in Variable</Label>
              <Input
                value={(localData as any).variableName || ""}
                onChange={(e) => handleChange("variableName", e.target.value)}
                placeholder="webhook_response"
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={(localData as any).continueOnFailure || false}
                onCheckedChange={(checked) => handleChange("continueOnFailure", checked)}
              />
              <Label>Continue on failure</Label>
            </div>
          </div>
        )

      case "conditional":
        return (
          <div className="space-y-4">
            <div>
              <Label>Condition Type</Label>
              <Select
                value={(localData as any).conditionType || "caller_id"}
                onValueChange={(value) => handleChange("conditionType", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="caller_id">Caller ID</SelectItem>
                  <SelectItem value="variable">Variable</SelectItem>
                  <SelectItem value="time">Time</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(localData as any).conditionType === "variable" && (
              <div>
                <Label>Variable Name</Label>
                <Input
                  value={(localData as any).variableName || ""}
                  onChange={(e) => handleChange("variableName", e.target.value)}
                  placeholder="my_variable"
                />
              </div>
            )}
            <div>
              <Label>Operator</Label>
              <Select
                value={(localData as any).operator || "equals"}
                onValueChange={(value) => handleChange("operator", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="equals">Equals</SelectItem>
                  <SelectItem value="contains">Contains</SelectItem>
                  <SelectItem value="starts_with">Starts With</SelectItem>
                  <SelectItem value="regex">Matches Regex</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Value</Label>
              <Input
                value={(localData as any).value || ""}
                onChange={(e) => handleChange("value", e.target.value)}
                placeholder="Value to compare"
              />
            </div>
          </div>
        )

      case "wait":
        return (
          <div className="space-y-4">
            <div>
              <Label>Duration (seconds)</Label>
              <Input
                type="number"
                value={(localData as any).duration || 5}
                onChange={(e) => handleChange("duration", parseInt(e.target.value))}
                min={1}
                max={300}
              />
            </div>
          </div>
        )

      case "hangup":
        return (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Switch
                checked={(localData as any).playMessage || false}
                onCheckedChange={(checked) => handleChange("playMessage", checked)}
              />
              <Label>Play message before hangup</Label>
            </div>
            {(localData as any).playMessage && (
              <div>
                <Label>Message</Label>
                <Textarea
                  value={(localData as any).message || ""}
                  onChange={(e) => handleChange("message", e.target.value)}
                  placeholder="Thank you for calling. Goodbye."
                  rows={2}
                />
              </div>
            )}
          </div>
        )

      case "recording":
        return (
          <div className="space-y-4">
            <div>
              <Label>Action</Label>
              <Select
                value={(localData as any).action || "start"}
                onValueChange={(value) => handleChange("action", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="start">Start Recording</SelectItem>
                  <SelectItem value="stop">Stop Recording</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )

      case "set-variable":
        return (
          <div className="space-y-4">
            <div>
              <Label>Variable Name</Label>
              <Input
                value={(localData as any).variableName || ""}
                onChange={(e) => handleChange("variableName", e.target.value)}
                placeholder="my_variable"
              />
            </div>
            <div>
              <Label>Value</Label>
              <Input
                value={(localData as any).variableValue || ""}
                onChange={(e) => handleChange("variableValue", e.target.value)}
                placeholder="value"
              />
            </div>
          </div>
        )

      default:
        return <p className="text-slate-400 text-sm">No settings available</p>
    }
  }

  const nodeTypeLabels: Record<string, string> = {
    "inbound-number": "Inbound Number",
    extension: "Extension",
    "call-group": "Call Group",
    "ivr-menu": "IVR Menu",
    "time-condition": "Time Condition",
    voicemail: "Voicemail",
    "external-number": "External Number",
    "play-audio": "Play Audio",
    webhook: "Webhook",
    conditional: "Conditional",
    wait: "Wait",
    hangup: "Hangup",
    recording: "Recording",
    "set-variable": "Set Variable",
  }

  return (
    <div className="w-80 bg-slate-900 border-l border-slate-700 overflow-y-auto">
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-300">
            {nodeTypeLabels[node.type || ""] || "Node Settings"}
          </h3>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="space-y-4">
          <div>
            <Label>Label</Label>
            <Input
              value={(localData as any).label || ""}
              onChange={(e) => handleChange("label", e.target.value)}
              placeholder="Custom label"
            />
          </div>

          {renderSettings()}
        </div>
      </div>
    </div>
  )
}

export default memo(NodeSettingsPanel)
