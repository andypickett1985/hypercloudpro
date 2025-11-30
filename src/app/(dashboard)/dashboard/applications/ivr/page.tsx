"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Menu,
  Plus,
  Edit,
  Trash2,
  Loader2,
  RefreshCw,
  Phone,
  PhoneOff,
  Play,
  Volume2,
  Upload,
  Wand2,
} from "lucide-react"

interface IvrOption {
  id?: string
  digit: string
  label: string
  destType: string
  destination: string
  enabled: boolean
}

interface IvrMenu {
  id: string
  name: string
  description: string | null
  extension: string
  directDialEnabled: boolean
  greetingType: string
  greetingText: string | null
  greetingFile: string | null
  greetingVoiceId: string | null
  timeout: number
  timeoutRetries: number
  timeoutAction: string
  timeoutDestType: string | null
  timeoutDestination: string | null
  invalidRetries: number
  invalidAction: string
  invalidDestType: string | null
  invalidDestination: string | null
  enabled: boolean
  options: IvrOption[]
  parentIvr?: { id: string; name: string; extension: string } | null
  subMenus?: { id: string; name: string; extension: string }[]
}

interface Tenant {
  id: string
  name: string
}

interface Voice {
  voice_id: string
  name: string
}

const DTMF_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"]

const DEST_TYPES = [
  { value: "extension", label: "Extension" },
  { value: "external", label: "External Number" },
  { value: "voicemail", label: "Voicemail" },
  { value: "ivr", label: "IVR Sub-menu" },
  { value: "time_condition", label: "Time Condition" },
  { value: "hangup", label: "Hang Up" },
]

const ACTIONS = [
  { value: "replay", label: "Replay greeting" },
  { value: "route", label: "Route to destination" },
  { value: "hangup", label: "Hang up" },
]

export default function IvrPage() {
  const { data: session } = useSession()

  const [ivrMenus, setIvrMenus] = useState<IvrMenu[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Tenant selector for superadmin
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingIvr, setEditingIvr] = useState<IvrMenu | null>(null)

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    directDialEnabled: false,
    greetingType: "tts",
    greetingText: "",
    greetingVoiceId: "",
    timeout: 10,
    timeoutRetries: 3,
    timeoutAction: "replay",
    timeoutDestType: "",
    timeoutDestination: "",
    invalidRetries: 3,
    invalidAction: "replay",
    invalidDestType: "",
    invalidDestination: "",
  })
  const [options, setOptions] = useState<Record<string, IvrOption>>({})

  // TTS generation state
  const [voices, setVoices] = useState<Voice[]>([])
  const [generatingTts, setGeneratingTts] = useState(false)
  const [previewAudio, setPreviewAudio] = useState<string | null>(null)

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

  // Fetch ElevenLabs voices
  useEffect(() => {
    fetch("/api/elevenlabs/voices")
      .then((res) => res.json())
      .then((data) => setVoices(data.voices || []))
      .catch(() => setVoices([]))
  }, [])

  const fetchIvrMenus = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (selectedTenant) params.set("tenantId", selectedTenant.id)
      const res = await fetch(`/api/ivr?${params}`)
      const data = await res.json()
      setIvrMenus(data.ivrMenus || [])
    } catch (error) {
      console.error("Error fetching IVR menus:", error)
    } finally {
      setLoading(false)
    }
  }, [selectedTenant])

  useEffect(() => {
    if (session?.user?.role === "superadmin" && !selectedTenant) return
    fetchIvrMenus()
  }, [session, selectedTenant, fetchIvrMenus])

  const openModal = (ivr?: IvrMenu) => {
    if (ivr) {
      setEditingIvr(ivr)
      setFormData({
        name: ivr.name,
        description: ivr.description || "",
        directDialEnabled: ivr.directDialEnabled,
        greetingType: ivr.greetingType,
        greetingText: ivr.greetingText || "",
        greetingVoiceId: ivr.greetingVoiceId || "",
        timeout: ivr.timeout,
        timeoutRetries: ivr.timeoutRetries,
        timeoutAction: ivr.timeoutAction,
        timeoutDestType: ivr.timeoutDestType || "",
        timeoutDestination: ivr.timeoutDestination || "",
        invalidRetries: ivr.invalidRetries,
        invalidAction: ivr.invalidAction,
        invalidDestType: ivr.invalidDestType || "",
        invalidDestination: ivr.invalidDestination || "",
      })
      // Convert options array to record by digit
      const opts: Record<string, IvrOption> = {}
      for (const opt of ivr.options) {
        opts[opt.digit] = opt
      }
      setOptions(opts)
      if (ivr.greetingFile) {
        setPreviewAudio(`/api/ivr/${ivr.id}/greeting`)
      }
    } else {
      setEditingIvr(null)
      setFormData({
        name: "",
        description: "",
        directDialEnabled: false,
        greetingType: "tts",
        greetingText: "",
        greetingVoiceId: voices[0]?.voice_id || "",
        timeout: 10,
        timeoutRetries: 3,
        timeoutAction: "replay",
        timeoutDestType: "",
        timeoutDestination: "",
        invalidRetries: 3,
        invalidAction: "replay",
        invalidDestType: "",
        invalidDestination: "",
      })
      setOptions({})
      setPreviewAudio(null)
    }
    setModalOpen(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      // Convert options record to array
      const optionsArray = Object.values(options).filter(
        (opt) => opt.destType && opt.destType !== ""
      )

      const payload = {
        ...formData,
        options: optionsArray,
        tenantId: selectedTenant?.id,
      }

      if (editingIvr) {
        await fetch(`/api/ivr/${editingIvr.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      } else {
        await fetch("/api/ivr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      }

      setModalOpen(false)
      fetchIvrMenus()
    } catch (error) {
      console.error("Error saving IVR:", error)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this IVR menu?")) return
    try {
      await fetch(`/api/ivr/${id}`, { method: "DELETE" })
      fetchIvrMenus()
    } catch (error) {
      console.error("Error deleting IVR:", error)
    }
  }

  const generateTts = async () => {
    if (!editingIvr || !formData.greetingText) return
    setGeneratingTts(true)
    try {
      const res = await fetch(`/api/ivr/${editingIvr.id}/greeting`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: formData.greetingText,
          voiceId: formData.greetingVoiceId,
        }),
      })
      if (res.ok) {
        setPreviewAudio(`/api/ivr/${editingIvr.id}/greeting?t=${Date.now()}`)
      }
    } catch (error) {
      console.error("Error generating TTS:", error)
    } finally {
      setGeneratingTts(false)
    }
  }

  const updateOption = (digit: string, field: keyof IvrOption, value: string | boolean) => {
    setOptions((prev) => ({
      ...prev,
      [digit]: {
        ...prev[digit],
        digit,
        label: prev[digit]?.label || "",
        destType: prev[digit]?.destType || "",
        destination: prev[digit]?.destination || "",
        enabled: prev[digit]?.enabled ?? true,
        [field]: value,
      },
    }))
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Menu className="h-8 w-8 text-teal-600" />
          <div>
            <h1 className="text-2xl font-bold">IVR Auto Attendants</h1>
            <p className="text-muted-foreground">
              Create and manage interactive voice response menus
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
          <Button variant="outline" onClick={fetchIvrMenus}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button onClick={() => openModal()}>
            <Plus className="h-4 w-4 mr-2" />
            Add IVR
          </Button>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : ivrMenus.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No IVR menus configured. Click &quot;Add IVR&quot; to create one.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Extension</TableHead>
                  <TableHead>Direct Dial</TableHead>
                  <TableHead>Options</TableHead>
                  <TableHead>Greeting</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ivrMenus.map((ivr) => (
                  <TableRow key={ivr.id}>
                    <TableCell>
                      <div className="font-medium">{ivr.name}</div>
                      {ivr.description && (
                        <div className="text-sm text-muted-foreground">
                          {ivr.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {ivr.extension}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {ivr.directDialEnabled ? (
                        <Phone className="h-4 w-4 text-green-500" />
                      ) : (
                        <PhoneOff className="h-4 w-4 text-gray-400" />
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {ivr.options.filter((o) => o.enabled).map((opt) => (
                          <Badge key={opt.digit} variant="secondary" className="text-xs">
                            {opt.digit}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={ivr.greetingFile ? "default" : "outline"}>
                        {ivr.greetingType === "tts"
                          ? "TTS"
                          : ivr.greetingType === "upload"
                          ? "Uploaded"
                          : "None"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={ivr.enabled}
                        onCheckedChange={async (enabled) => {
                          await fetch(`/api/ivr/${ivr.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ enabled }),
                          })
                          fetchIvrMenus()
                        }}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openModal(ivr)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-500"
                          onClick={() => handleDelete(ivr.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingIvr ? `Edit IVR: ${editingIvr.name}` : "Create IVR Menu"}
            </DialogTitle>
            <DialogDescription>
              Configure the IVR auto attendant settings and menu options
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="basic" className="mt-4">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="basic">Basic</TabsTrigger>
              <TabsTrigger value="greeting">Greeting</TabsTrigger>
              <TabsTrigger value="options">DTMF Options</TabsTrigger>
              <TabsTrigger value="timeout">Timeout/Invalid</TabsTrigger>
            </TabsList>

            {/* Basic Tab */}
            <TabsContent value="basic" className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Name *</Label>
                  <Input
                    placeholder="Main Menu"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                  />
                </div>
                {editingIvr && (
                  <div className="space-y-2">
                    <Label>Extension</Label>
                    <Input value={editingIvr.extension} disabled />
                    <p className="text-xs text-muted-foreground">
                      Auto-assigned from 9000-9999 range
                    </p>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  placeholder="Optional description..."
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                />
              </div>
              <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div>
                  <Label>Direct Dial</Label>
                  <p className="text-sm text-muted-foreground">
                    Allow callers to dial extensions directly from this menu
                  </p>
                </div>
                <Switch
                  checked={formData.directDialEnabled}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, directDialEnabled: checked })
                  }
                />
              </div>
            </TabsContent>

            {/* Greeting Tab */}
            <TabsContent value="greeting" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Greeting Type</Label>
                <Select
                  value={formData.greetingType}
                  onValueChange={(value) =>
                    setFormData({ ...formData, greetingType: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tts">Text-to-Speech</SelectItem>
                    <SelectItem value="upload">Upload Audio</SelectItem>
                    <SelectItem value="none">No Greeting</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.greetingType === "tts" && (
                <>
                  <div className="space-y-2">
                    <Label>Voice</Label>
                    <Select
                      value={formData.greetingVoiceId}
                      onValueChange={(value) =>
                        setFormData({ ...formData, greetingVoiceId: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a voice" />
                      </SelectTrigger>
                      <SelectContent>
                        {voices.map((voice) => (
                          <SelectItem key={voice.voice_id} value={voice.voice_id}>
                            {voice.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Greeting Text</Label>
                    <Textarea
                      placeholder="Welcome to Example Company. For sales, press 1. For support, press 2..."
                      value={formData.greetingText}
                      onChange={(e) =>
                        setFormData({ ...formData, greetingText: e.target.value })
                      }
                      rows={4}
                    />
                  </div>
                  {editingIvr && (
                    <Button
                      onClick={generateTts}
                      disabled={generatingTts || !formData.greetingText}
                    >
                      {generatingTts ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Wand2 className="h-4 w-4 mr-2" />
                      )}
                      Generate Audio
                    </Button>
                  )}
                </>
              )}

              {formData.greetingType === "upload" && editingIvr && (
                <div className="space-y-2">
                  <Label>Upload Audio File</Label>
                  <Input
                    type="file"
                    accept="audio/mp3,audio/wav"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const formDataUpload = new FormData()
                      formDataUpload.append("file", file)
                      await fetch(`/api/ivr/${editingIvr.id}/greeting`, {
                        method: "PUT",
                        body: formDataUpload,
                      })
                      setPreviewAudio(`/api/ivr/${editingIvr.id}/greeting?t=${Date.now()}`)
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Supported formats: MP3, WAV
                  </p>
                </div>
              )}

              {previewAudio && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Volume2 className="h-4 w-4" />
                      Preview
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <audio controls src={previewAudio} className="w-full" />
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* DTMF Options Tab */}
            <TabsContent value="options" className="mt-4">
              <div className="grid grid-cols-3 gap-3">
                {DTMF_DIGITS.map((digit) => {
                  const opt = options[digit]
                  const isConfigured = opt?.destType && opt.destType !== ""
                  return (
                    <Card
                      key={digit}
                      className={`cursor-pointer transition-colors ${
                        isConfigured
                          ? "border-teal-500 bg-teal-50 dark:bg-teal-900/20"
                          : ""
                      }`}
                    >
                      <CardContent className="pt-4">
                        <div className="text-center mb-3">
                          <div className="text-2xl font-bold">{digit}</div>
                          {opt?.label && (
                            <div className="text-xs text-muted-foreground">
                              {opt.label}
                            </div>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Input
                            placeholder="Label (e.g., Sales)"
                            value={opt?.label || ""}
                            onChange={(e) =>
                              updateOption(digit, "label", e.target.value)
                            }
                            className="text-xs"
                          />
                          <Select
                            value={opt?.destType || ""}
                            onValueChange={(value) =>
                              updateOption(digit, "destType", value)
                            }
                          >
                            <SelectTrigger className="text-xs">
                              <SelectValue placeholder="Action..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="">Not configured</SelectItem>
                              {DEST_TYPES.map((dt) => (
                                <SelectItem key={dt.value} value={dt.value}>
                                  {dt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {opt?.destType && opt.destType !== "hangup" && (
                            <Input
                              placeholder={
                                opt.destType === "extension"
                                  ? "Extension #"
                                  : opt.destType === "external"
                                  ? "Phone number"
                                  : "Destination"
                              }
                              value={opt?.destination || ""}
                              onChange={(e) =>
                                updateOption(digit, "destination", e.target.value)
                              }
                              className="text-xs"
                            />
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </TabsContent>

            {/* Timeout/Invalid Tab */}
            <TabsContent value="timeout" className="space-y-6 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Timeout Settings</CardTitle>
                  <CardDescription>
                    What happens when no key is pressed
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>Timeout (seconds)</Label>
                      <Input
                        type="number"
                        min="1"
                        max="60"
                        value={formData.timeout}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            timeout: parseInt(e.target.value) || 10,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Retries</Label>
                      <Input
                        type="number"
                        min="0"
                        max="10"
                        value={formData.timeoutRetries}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            timeoutRetries: parseInt(e.target.value) || 3,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Action</Label>
                      <Select
                        value={formData.timeoutAction}
                        onValueChange={(value) =>
                          setFormData({ ...formData, timeoutAction: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ACTIONS.map((a) => (
                            <SelectItem key={a.value} value={a.value}>
                              {a.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {formData.timeoutAction === "route" && (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Destination Type</Label>
                        <Select
                          value={formData.timeoutDestType}
                          onValueChange={(value) =>
                            setFormData({ ...formData, timeoutDestType: value })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                          <SelectContent>
                            {DEST_TYPES.map((dt) => (
                              <SelectItem key={dt.value} value={dt.value}>
                                {dt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Destination</Label>
                        <Input
                          value={formData.timeoutDestination}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              timeoutDestination: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Invalid Key Settings</CardTitle>
                  <CardDescription>
                    What happens when an invalid key is pressed
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Retries</Label>
                      <Input
                        type="number"
                        min="0"
                        max="10"
                        value={formData.invalidRetries}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            invalidRetries: parseInt(e.target.value) || 3,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Action</Label>
                      <Select
                        value={formData.invalidAction}
                        onValueChange={(value) =>
                          setFormData({ ...formData, invalidAction: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ACTIONS.map((a) => (
                            <SelectItem key={a.value} value={a.value}>
                              {a.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {formData.invalidAction === "route" && (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Destination Type</Label>
                        <Select
                          value={formData.invalidDestType}
                          onValueChange={(value) =>
                            setFormData({ ...formData, invalidDestType: value })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                          <SelectContent>
                            {DEST_TYPES.map((dt) => (
                              <SelectItem key={dt.value} value={dt.value}>
                                {dt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Destination</Label>
                        <Input
                          value={formData.invalidDestination}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              invalidDestination: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <DialogFooter className="mt-6">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving || !formData.name}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {editingIvr ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}


