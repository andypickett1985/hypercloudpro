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
  Users,
  Plus,
  Edit,
  Trash2,
  Loader2,
  RefreshCw,
  Volume2,
  Wand2,
  GripVertical,
  X,
  ListOrdered,
  Shuffle,
  RotateCcw,
  Radio,
} from "lucide-react"

interface CallGroupMember {
  id?: string
  memberType: string
  destination: string
  timeout: number
  delay: number
  priority: number
  enabled: boolean
}

interface CallGroup {
  id: string
  name: string
  description: string | null
  extension: string
  strategy: string
  callerIdPrefix: string | null
  ringTimeout: number
  holdMusicFile: string | null
  ringMusicFile: string | null
  greetingFile: string | null
  greetingText: string | null
  greetingVoiceId: string | null
  queueEnabled: boolean
  maxQueueSize: number
  maxWaitTime: number
  queueAnnouncePosition: boolean
  queueAnnounceWaitTime: boolean
  queueAnnounceInterval: number
  queueAnnouncementFile: string | null
  queueMusicFile: string | null
  exitAction: string
  exitDestType: string | null
  exitDestination: string | null
  exitKey: string | null
  noAnswerAction: string
  noAnswerDestType: string | null
  noAnswerDestination: string | null
  enabled: boolean
  members: CallGroupMember[]
}

interface Tenant {
  id: string
  name: string
}

interface Voice {
  voice_id: string
  name: string
}

interface Extension {
  id: string
  extensionNumber: string
  name: string | null
}

const STRATEGIES = [
  { value: "simultaneous", label: "Simultaneous (Ring All)", icon: Radio },
  { value: "sequential", label: "Sequential (One by One)", icon: ListOrdered },
  { value: "random", label: "Random Order", icon: Shuffle },
  { value: "round_robin", label: "Round Robin", icon: RotateCcw },
]

const EXIT_ACTIONS = [
  { value: "voicemail", label: "Voicemail" },
  { value: "extension", label: "Extension" },
  { value: "external", label: "External Number" },
  { value: "ivr", label: "IVR Menu" },
  { value: "hangup", label: "Hang Up" },
]

const NO_ANSWER_ACTIONS = [
  { value: "queue", label: "Put in Queue" },
  { value: "voicemail", label: "Voicemail" },
  { value: "extension", label: "Extension" },
  { value: "external", label: "External Number" },
  { value: "ivr", label: "IVR Menu" },
  { value: "hangup", label: "Hang Up" },
]

export default function CallGroupsPage() {
  const { data: session } = useSession()

  const [callGroups, setCallGroups] = useState<CallGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Tenant selector for superadmin
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)

  // Extensions for member selection
  const [extensions, setExtensions] = useState<Extension[]>([])

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<CallGroup | null>(null)

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    strategy: "simultaneous",
    callerIdPrefix: "",
    ringTimeout: 30,
    queueEnabled: false,
    maxQueueSize: 10,
    maxWaitTime: 300,
    queueAnnouncePosition: true,
    queueAnnounceWaitTime: false,
    queueAnnounceInterval: 30,
    exitAction: "voicemail",
    exitDestType: "",
    exitDestination: "",
    exitKey: "0",
    noAnswerAction: "queue",
    noAnswerDestType: "",
    noAnswerDestination: "",
  })
  const [members, setMembers] = useState<CallGroupMember[]>([])
  const [greetingText, setGreetingText] = useState("")
  const [greetingVoiceId, setGreetingVoiceId] = useState("")

  // Voices for TTS
  const [voices, setVoices] = useState<Voice[]>([])
  const [generatingTts, setGeneratingTts] = useState(false)
  const [previewAudio, setPreviewAudio] = useState<string | null>(null)

  // New member form
  const [newMember, setNewMember] = useState({
    memberType: "extension",
    destination: "",
    timeout: 20,
    delay: 0,
  })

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

  // Fetch extensions for member selection
  const fetchExtensions = useCallback(async () => {
    const params = new URLSearchParams()
    if (selectedTenant) params.set("tenantId", selectedTenant.id)
    const res = await fetch(`/api/extensions?${params}`)
    const data = await res.json()
    setExtensions(data.extensions || [])
  }, [selectedTenant])

  useEffect(() => {
    if (session?.user?.role === "superadmin" && !selectedTenant) return
    fetchExtensions()
  }, [session, selectedTenant, fetchExtensions])

  const fetchCallGroups = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (selectedTenant) params.set("tenantId", selectedTenant.id)
      const res = await fetch(`/api/call-groups?${params}`)
      const data = await res.json()
      setCallGroups(data.callGroups || [])
    } catch (error) {
      console.error("Error fetching call groups:", error)
    } finally {
      setLoading(false)
    }
  }, [selectedTenant])

  useEffect(() => {
    if (session?.user?.role === "superadmin" && !selectedTenant) return
    fetchCallGroups()
  }, [session, selectedTenant, fetchCallGroups])

  const openModal = (group?: CallGroup) => {
    if (group) {
      setEditingGroup(group)
      setFormData({
        name: group.name,
        description: group.description || "",
        strategy: group.strategy,
        callerIdPrefix: group.callerIdPrefix || "",
        ringTimeout: group.ringTimeout,
        queueEnabled: group.queueEnabled,
        maxQueueSize: group.maxQueueSize,
        maxWaitTime: group.maxWaitTime,
        queueAnnouncePosition: group.queueAnnouncePosition,
        queueAnnounceWaitTime: group.queueAnnounceWaitTime,
        queueAnnounceInterval: group.queueAnnounceInterval,
        exitAction: group.exitAction,
        exitDestType: group.exitDestType || "",
        exitDestination: group.exitDestination || "",
        exitKey: group.exitKey || "0",
        noAnswerAction: group.noAnswerAction,
        noAnswerDestType: group.noAnswerDestType || "",
        noAnswerDestination: group.noAnswerDestination || "",
      })
      setMembers(group.members.map((m, i) => ({ ...m, priority: i })))
      setGreetingText(group.greetingText || "")
      setGreetingVoiceId(group.greetingVoiceId || "")
      if (group.greetingFile) {
        setPreviewAudio(`/api/call-groups/${group.id}/greeting`)
      }
    } else {
      setEditingGroup(null)
      setFormData({
        name: "",
        description: "",
        strategy: "simultaneous",
        callerIdPrefix: "",
        ringTimeout: 30,
        queueEnabled: false,
        maxQueueSize: 10,
        maxWaitTime: 300,
        queueAnnouncePosition: true,
        queueAnnounceWaitTime: false,
        queueAnnounceInterval: 30,
        exitAction: "voicemail",
        exitDestType: "",
        exitDestination: "",
        exitKey: "0",
        noAnswerAction: "queue",
        noAnswerDestType: "",
        noAnswerDestination: "",
      })
      setMembers([])
      setGreetingText("")
      setGreetingVoiceId(voices[0]?.voice_id || "")
      setPreviewAudio(null)
    }
    setModalOpen(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const payload = {
        ...formData,
        greetingText,
        greetingVoiceId,
        members: members.map((m, i) => ({ ...m, priority: i })),
        tenantId: selectedTenant?.id,
      }

      if (editingGroup) {
        await fetch(`/api/call-groups/${editingGroup.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      } else {
        await fetch("/api/call-groups", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      }

      setModalOpen(false)
      fetchCallGroups()
    } catch (error) {
      console.error("Error saving call group:", error)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this call group?")) return
    try {
      await fetch(`/api/call-groups/${id}`, { method: "DELETE" })
      fetchCallGroups()
    } catch (error) {
      console.error("Error deleting call group:", error)
    }
  }

  const generateTts = async () => {
    if (!editingGroup || !greetingText) return
    setGeneratingTts(true)
    try {
      const res = await fetch(`/api/call-groups/${editingGroup.id}/greeting`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: greetingText,
          voiceId: greetingVoiceId,
          type: "greeting",
        }),
      })
      if (res.ok) {
        setPreviewAudio(`/api/call-groups/${editingGroup.id}/greeting?t=${Date.now()}`)
      }
    } catch (error) {
      console.error("Error generating TTS:", error)
    } finally {
      setGeneratingTts(false)
    }
  }

  const addMember = () => {
    if (!newMember.destination) return
    setMembers([
      ...members,
      {
        ...newMember,
        priority: members.length,
        enabled: true,
      },
    ])
    setNewMember({
      memberType: "extension",
      destination: "",
      timeout: 20,
      delay: 0,
    })
  }

  const removeMember = (index: number) => {
    setMembers(members.filter((_, i) => i !== index))
  }

  const moveMember = (index: number, direction: "up" | "down") => {
    if (
      (direction === "up" && index === 0) ||
      (direction === "down" && index === members.length - 1)
    )
      return
    const newMembers = [...members]
    const swapIndex = direction === "up" ? index - 1 : index + 1
    ;[newMembers[index], newMembers[swapIndex]] = [
      newMembers[swapIndex],
      newMembers[index],
    ]
    setMembers(newMembers)
  }

  const getStrategyIcon = (strategy: string) => {
    const s = STRATEGIES.find((s) => s.value === strategy)
    return s ? s.icon : Radio
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="h-8 w-8 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold">Call Groups</h1>
            <p className="text-muted-foreground">
              Manage ring groups and call queues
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
          <Button variant="outline" onClick={fetchCallGroups}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button onClick={() => openModal()}>
            <Plus className="h-4 w-4 mr-2" />
            Add Call Group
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
          ) : callGroups.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No call groups configured. Click &quot;Add Call Group&quot; to create one.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Extension</TableHead>
                  <TableHead>Strategy</TableHead>
                  <TableHead>Members</TableHead>
                  <TableHead>Queue</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {callGroups.map((group) => {
                  const StrategyIcon = getStrategyIcon(group.strategy)
                  return (
                    <TableRow key={group.id}>
                      <TableCell>
                        <div className="font-medium">{group.name}</div>
                        {group.description && (
                          <div className="text-sm text-muted-foreground">
                            {group.description}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono">
                          {group.extension}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <StrategyIcon className="h-4 w-4" />
                          <span className="text-sm capitalize">
                            {group.strategy.replace("_", " ")}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {group.members.filter((m) => m.enabled).length} members
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {group.queueEnabled ? (
                          <Badge className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                            Queue ON
                          </Badge>
                        ) : (
                          <Badge variant="outline">Queue OFF</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={group.enabled}
                          onCheckedChange={async (enabled) => {
                            await fetch(`/api/call-groups/${group.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ enabled }),
                            })
                            fetchCallGroups()
                          }}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openModal(group)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-red-500"
                            onClick={() => handleDelete(group.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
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
              {editingGroup ? `Edit: ${editingGroup.name}` : "Create Call Group"}
            </DialogTitle>
            <DialogDescription>
              Configure ring group settings, members, and queue options
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="basic" className="mt-4">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="basic">Basic</TabsTrigger>
              <TabsTrigger value="members">Members</TabsTrigger>
              <TabsTrigger value="greeting">Greeting</TabsTrigger>
              <TabsTrigger value="queue">Queue</TabsTrigger>
              <TabsTrigger value="exit">Exit Actions</TabsTrigger>
            </TabsList>

            {/* Basic Tab */}
            <TabsContent value="basic" className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Name *</Label>
                  <Input
                    placeholder="Sales Team"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                  />
                </div>
                {editingGroup && (
                  <div className="space-y-2">
                    <Label>Extension</Label>
                    <Input value={editingGroup.extension} disabled />
                    <p className="text-xs text-muted-foreground">
                      Auto-assigned from 8000-8999 range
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

              <div className="space-y-2">
                <Label>Ring Strategy</Label>
                <div className="grid grid-cols-2 gap-2">
                  {STRATEGIES.map((s) => (
                    <div
                      key={s.value}
                      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                        formData.strategy === s.value
                          ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20"
                          : "hover:bg-muted"
                      }`}
                      onClick={() =>
                        setFormData({ ...formData, strategy: s.value })
                      }
                    >
                      <div className="flex items-center gap-2">
                        <s.icon className="h-4 w-4" />
                        <span className="font-medium">{s.label}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Caller ID Prefix</Label>
                  <Input
                    placeholder="Sales: "
                    value={formData.callerIdPrefix}
                    onChange={(e) =>
                      setFormData({ ...formData, callerIdPrefix: e.target.value })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Added before caller name on endpoints
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Ring Timeout (seconds)</Label>
                  <Input
                    type="number"
                    min="5"
                    max="120"
                    value={formData.ringTimeout}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        ringTimeout: parseInt(e.target.value) || 30,
                      })
                    }
                  />
                </div>
              </div>
            </TabsContent>

            {/* Members Tab */}
            <TabsContent value="members" className="space-y-4 mt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Add Member</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1 space-y-2">
                      <Label>Type</Label>
                      <Select
                        value={newMember.memberType}
                        onValueChange={(value) =>
                          setNewMember({ ...newMember, memberType: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="extension">Extension</SelectItem>
                          <SelectItem value="external">External Number</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-[2] space-y-2">
                      <Label>
                        {newMember.memberType === "extension"
                          ? "Extension"
                          : "Phone Number"}
                      </Label>
                      {newMember.memberType === "extension" ? (
                        <Select
                          value={newMember.destination}
                          onValueChange={(value) =>
                            setNewMember({ ...newMember, destination: value })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select extension" />
                          </SelectTrigger>
                          <SelectContent>
                            {extensions.map((ext) => (
                              <SelectItem
                                key={ext.id}
                                value={ext.extensionNumber}
                              >
                                {ext.extensionNumber}
                                {ext.name && ` - ${ext.name}`}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          placeholder="+441234567890"
                          value={newMember.destination}
                          onChange={(e) =>
                            setNewMember({
                              ...newMember,
                              destination: e.target.value,
                            })
                          }
                        />
                      )}
                    </div>
                    <div className="w-24 space-y-2">
                      <Label>Timeout</Label>
                      <Input
                        type="number"
                        min="5"
                        max="60"
                        value={newMember.timeout}
                        onChange={(e) =>
                          setNewMember({
                            ...newMember,
                            timeout: parseInt(e.target.value) || 20,
                          })
                        }
                      />
                    </div>
                    <div className="w-24 space-y-2">
                      <Label>Delay</Label>
                      <Input
                        type="number"
                        min="0"
                        max="30"
                        value={newMember.delay}
                        onChange={(e) =>
                          setNewMember({
                            ...newMember,
                            delay: parseInt(e.target.value) || 0,
                          })
                        }
                      />
                    </div>
                    <Button onClick={addMember}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-2">
                {members.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground border rounded-lg">
                    No members added. Add extensions or external numbers above.
                  </div>
                ) : (
                  members.map((member, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-2 p-3 border rounded-lg bg-muted/30"
                    >
                      <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
                      <span className="font-mono text-sm w-8">{index + 1}.</span>
                      <Badge
                        variant={
                          member.memberType === "extension"
                            ? "default"
                            : "secondary"
                        }
                      >
                        {member.memberType === "extension" ? "Ext" : "External"}
                      </Badge>
                      <span className="flex-1 font-medium">
                        {member.destination}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {member.timeout}s timeout
                      </span>
                      {member.delay > 0 && (
                        <span className="text-sm text-muted-foreground">
                          +{member.delay}s delay
                        </span>
                      )}
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => moveMember(index, "up")}
                          disabled={index === 0}
                        >
                          ↑
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => moveMember(index, "down")}
                          disabled={index === members.length - 1}
                        >
                          ↓
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-500"
                          onClick={() => removeMember(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>

            {/* Greeting Tab */}
            <TabsContent value="greeting" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Voice</Label>
                <Select
                  value={greetingVoiceId}
                  onValueChange={setGreetingVoiceId}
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
                  placeholder="Thank you for calling our sales team. Please hold while we connect you..."
                  value={greetingText}
                  onChange={(e) => setGreetingText(e.target.value)}
                  rows={4}
                />
              </div>
              {editingGroup && (
                <Button
                  onClick={generateTts}
                  disabled={generatingTts || !greetingText}
                >
                  {generatingTts ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Wand2 className="h-4 w-4 mr-2" />
                  )}
                  Generate Audio
                </Button>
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

            {/* Queue Tab */}
            <TabsContent value="queue" className="space-y-4 mt-4">
              <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div>
                  <Label className="text-base">Enable Queue</Label>
                  <p className="text-sm text-muted-foreground">
                    Place callers in a queue when all members are busy
                  </p>
                </div>
                <Switch
                  checked={formData.queueEnabled}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, queueEnabled: checked })
                  }
                />
              </div>

              {formData.queueEnabled && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Max Queue Size</Label>
                      <Input
                        type="number"
                        min="1"
                        max="100"
                        value={formData.maxQueueSize}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            maxQueueSize: parseInt(e.target.value) || 10,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Max Wait Time (seconds)</Label>
                      <Input
                        type="number"
                        min="30"
                        max="3600"
                        value={formData.maxWaitTime}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            maxWaitTime: parseInt(e.target.value) || 300,
                          })
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        {Math.floor(formData.maxWaitTime / 60)} min{" "}
                        {formData.maxWaitTime % 60} sec
                      </p>
                    </div>
                  </div>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">
                        Queue Announcements
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Announce Position</Label>
                          <p className="text-sm text-muted-foreground">
                            &quot;You are caller number X&quot;
                          </p>
                        </div>
                        <Switch
                          checked={formData.queueAnnouncePosition}
                          onCheckedChange={(checked) =>
                            setFormData({
                              ...formData,
                              queueAnnouncePosition: checked,
                            })
                          }
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Announce Wait Time</Label>
                          <p className="text-sm text-muted-foreground">
                            Estimated wait time
                          </p>
                        </div>
                        <Switch
                          checked={formData.queueAnnounceWaitTime}
                          onCheckedChange={(checked) =>
                            setFormData({
                              ...formData,
                              queueAnnounceWaitTime: checked,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Announcement Interval (seconds)</Label>
                        <Input
                          type="number"
                          min="10"
                          max="120"
                          value={formData.queueAnnounceInterval}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              queueAnnounceInterval:
                                parseInt(e.target.value) || 30,
                            })
                          }
                        />
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>

            {/* Exit Actions Tab */}
            <TabsContent value="exit" className="space-y-4 mt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">No Answer Action</CardTitle>
                  <CardDescription>
                    What happens after ring timeout when no one answers
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Action</Label>
                    <Select
                      value={formData.noAnswerAction}
                      onValueChange={(value) =>
                        setFormData({ ...formData, noAnswerAction: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {NO_ANSWER_ACTIONS.map((a) => (
                          <SelectItem key={a.value} value={a.value}>
                            {a.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {formData.noAnswerAction !== "queue" &&
                    formData.noAnswerAction !== "hangup" && (
                      <div className="space-y-2">
                        <Label>Destination</Label>
                        <Input
                          value={formData.noAnswerDestination}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              noAnswerDestination: e.target.value,
                            })
                          }
                          placeholder={
                            formData.noAnswerAction === "external"
                              ? "+441234567890"
                              : "1001"
                          }
                        />
                      </div>
                    )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Queue Exit Action</CardTitle>
                  <CardDescription>
                    What happens when queue times out or caller presses exit key
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Action</Label>
                      <Select
                        value={formData.exitAction}
                        onValueChange={(value) =>
                          setFormData({ ...formData, exitAction: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {EXIT_ACTIONS.map((a) => (
                            <SelectItem key={a.value} value={a.value}>
                              {a.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Exit Key</Label>
                      <Select
                        value={formData.exitKey}
                        onValueChange={(value) =>
                          setFormData({ ...formData, exitKey: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="None" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">None</SelectItem>
                          {["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "#"].map(
                            (key) => (
                              <SelectItem key={key} value={key}>
                                {key}
                              </SelectItem>
                            )
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {formData.exitAction !== "hangup" && (
                    <div className="space-y-2">
                      <Label>Destination</Label>
                      <Input
                        value={formData.exitDestination}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            exitDestination: e.target.value,
                          })
                        }
                        placeholder={
                          formData.exitAction === "external"
                            ? "+441234567890"
                            : "1001"
                        }
                      />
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
              {editingGroup ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}


