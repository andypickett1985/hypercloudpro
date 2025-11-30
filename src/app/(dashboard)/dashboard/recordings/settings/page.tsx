"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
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
  Settings,
  Plus,
  Edit,
  Trash2,
  ArrowLeft,
  Loader2,
  ClipboardCheck,
  Scale,
} from "lucide-react"
import Link from "next/link"

interface QACriterion {
  id: string
  name: string
  description: string | null
  weight: number
  maxScore: number
  sortOrder: number
  enabled: boolean
}

interface CompliancePhrase {
  id: string
  phrase: string
  description: string | null
  required: boolean
  sortOrder: number
  enabled: boolean
}

interface Tenant {
  id: string
  name: string
}

export default function QASettingsPage() {
  const { data: session } = useSession()

  // Tenant selector for superadmin
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)

  // QA Criteria
  const [criteria, setCriteria] = useState<QACriterion[]>([])
  const [criteriaLoading, setCriteriaLoading] = useState(true)
  const [criterionModal, setCriterionModal] = useState(false)
  const [editingCriterion, setEditingCriterion] = useState<QACriterion | null>(null)
  const [criterionForm, setCriterionForm] = useState({
    name: "",
    description: "",
    weight: 1,
    maxScore: 5,
    enabled: true,
  })

  // Compliance Phrases
  const [phrases, setPhrases] = useState<CompliancePhrase[]>([])
  const [phrasesLoading, setPhrasesLoading] = useState(true)
  const [phraseModal, setPhraseModal] = useState(false)
  const [editingPhrase, setEditingPhrase] = useState<CompliancePhrase | null>(null)
  const [phraseForm, setPhraseForm] = useState({
    phrase: "",
    description: "",
    required: true,
    enabled: true,
  })

  const [saving, setSaving] = useState(false)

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

  const fetchCriteria = useCallback(async () => {
    setCriteriaLoading(true)
    try {
      const params = new URLSearchParams()
      if (selectedTenant) params.set("tenantId", selectedTenant.id)
      const res = await fetch(`/api/qa-criteria?${params}`)
      const data = await res.json()
      setCriteria(data.criteria || [])
    } catch (error) {
      console.error("Error fetching criteria:", error)
    } finally {
      setCriteriaLoading(false)
    }
  }, [selectedTenant])

  const fetchPhrases = useCallback(async () => {
    setPhrasesLoading(true)
    try {
      const params = new URLSearchParams()
      if (selectedTenant) params.set("tenantId", selectedTenant.id)
      const res = await fetch(`/api/compliance-phrases?${params}`)
      const data = await res.json()
      setPhrases(data.phrases || [])
    } catch (error) {
      console.error("Error fetching phrases:", error)
    } finally {
      setPhrasesLoading(false)
    }
  }, [selectedTenant])

  useEffect(() => {
    if (session?.user?.role === "superadmin" && !selectedTenant) return
    fetchCriteria()
    fetchPhrases()
  }, [session, selectedTenant, fetchCriteria, fetchPhrases])

  // Criterion CRUD
  const openCriterionModal = (criterion?: QACriterion) => {
    if (criterion) {
      setEditingCriterion(criterion)
      setCriterionForm({
        name: criterion.name,
        description: criterion.description || "",
        weight: criterion.weight,
        maxScore: criterion.maxScore,
        enabled: criterion.enabled,
      })
    } else {
      setEditingCriterion(null)
      setCriterionForm({
        name: "",
        description: "",
        weight: 1,
        maxScore: 5,
        enabled: true,
      })
    }
    setCriterionModal(true)
  }

  const saveCriterion = async () => {
    setSaving(true)
    try {
      if (editingCriterion) {
        await fetch(`/api/qa-criteria/${editingCriterion.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(criterionForm),
        })
      } else {
        await fetch("/api/qa-criteria", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...criterionForm,
            tenantId: selectedTenant?.id,
          }),
        })
      }
      setCriterionModal(false)
      fetchCriteria()
    } catch (error) {
      console.error("Error saving criterion:", error)
    } finally {
      setSaving(false)
    }
  }

  const deleteCriterion = async (id: string) => {
    if (!confirm("Delete this scoring criterion?")) return
    try {
      await fetch(`/api/qa-criteria/${id}`, { method: "DELETE" })
      fetchCriteria()
    } catch (error) {
      console.error("Error deleting criterion:", error)
    }
  }

  // Phrase CRUD
  const openPhraseModal = (phrase?: CompliancePhrase) => {
    if (phrase) {
      setEditingPhrase(phrase)
      setPhraseForm({
        phrase: phrase.phrase,
        description: phrase.description || "",
        required: phrase.required,
        enabled: phrase.enabled,
      })
    } else {
      setEditingPhrase(null)
      setPhraseForm({
        phrase: "",
        description: "",
        required: true,
        enabled: true,
      })
    }
    setPhraseModal(true)
  }

  const savePhrase = async () => {
    setSaving(true)
    try {
      if (editingPhrase) {
        await fetch(`/api/compliance-phrases/${editingPhrase.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(phraseForm),
        })
      } else {
        await fetch("/api/compliance-phrases", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...phraseForm,
            tenantId: selectedTenant?.id,
          }),
        })
      }
      setPhraseModal(false)
      fetchPhrases()
    } catch (error) {
      console.error("Error saving phrase:", error)
    } finally {
      setSaving(false)
    }
  }

  const deletePhrase = async (id: string) => {
    if (!confirm("Delete this compliance phrase?")) return
    try {
      await fetch(`/api/compliance-phrases/${id}`, { method: "DELETE" })
      fetchPhrases()
    } catch (error) {
      console.error("Error deleting phrase:", error)
    }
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
          <div className="flex items-center gap-3">
            <Settings className="h-8 w-8 text-blue-600" />
            <div>
              <h1 className="text-2xl font-bold">QA Settings</h1>
              <p className="text-muted-foreground">
                Configure scoring criteria and compliance phrases
              </p>
            </div>
          </div>
        </div>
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
      </div>

      <Tabs defaultValue="criteria">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="criteria" className="flex items-center gap-2">
            <Scale className="h-4 w-4" />
            Scoring Criteria
          </TabsTrigger>
          <TabsTrigger value="compliance" className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4" />
            Compliance Phrases
          </TabsTrigger>
        </TabsList>

        {/* Scoring Criteria Tab */}
        <TabsContent value="criteria" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Scoring Criteria</CardTitle>
                <CardDescription>
                  Define criteria for evaluating call quality
                </CardDescription>
              </div>
              <Button onClick={() => openCriterionModal()}>
                <Plus className="h-4 w-4 mr-2" />
                Add Criterion
              </Button>
            </CardHeader>
            <CardContent>
              {criteriaLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : criteria.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No scoring criteria defined. Add criteria to score call recordings.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Weight</TableHead>
                      <TableHead>Max Score</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {criteria.map((criterion) => (
                      <TableRow key={criterion.id}>
                        <TableCell className="font-medium">{criterion.name}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {criterion.description || "-"}
                        </TableCell>
                        <TableCell>{criterion.weight}x</TableCell>
                        <TableCell>{criterion.maxScore}</TableCell>
                        <TableCell>
                          <Switch
                            checked={criterion.enabled}
                            onCheckedChange={async (enabled) => {
                              await fetch(`/api/qa-criteria/${criterion.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ enabled }),
                              })
                              fetchCriteria()
                            }}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openCriterionModal(criterion)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-red-500"
                              onClick={() => deleteCriterion(criterion.id)}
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
        </TabsContent>

        {/* Compliance Phrases Tab */}
        <TabsContent value="compliance" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Compliance Phrases</CardTitle>
                <CardDescription>
                  Define phrases that agents should say during calls
                </CardDescription>
              </div>
              <Button onClick={() => openPhraseModal()}>
                <Plus className="h-4 w-4 mr-2" />
                Add Phrase
              </Button>
            </CardHeader>
            <CardContent>
              {phrasesLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : phrases.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No compliance phrases defined. Add phrases to check for during calls.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Phrase</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Required</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {phrases.map((phrase) => (
                      <TableRow key={phrase.id}>
                        <TableCell className="font-medium font-mono">
                          &quot;{phrase.phrase}&quot;
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {phrase.description || "-"}
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={phrase.required}
                            onCheckedChange={async (required) => {
                              await fetch(`/api/compliance-phrases/${phrase.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ required }),
                              })
                              fetchPhrases()
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={phrase.enabled}
                            onCheckedChange={async (enabled) => {
                              await fetch(`/api/compliance-phrases/${phrase.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ enabled }),
                              })
                              fetchPhrases()
                            }}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openPhraseModal(phrase)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-red-500"
                              onClick={() => deletePhrase(phrase.id)}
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
        </TabsContent>
      </Tabs>

      {/* Criterion Modal */}
      <Dialog open={criterionModal} onOpenChange={setCriterionModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCriterion ? "Edit Criterion" : "Add Criterion"}
            </DialogTitle>
            <DialogDescription>
              Define a scoring criterion for call quality assessment
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                placeholder="e.g., Greeting, Problem Resolution"
                value={criterionForm.name}
                onChange={(e) =>
                  setCriterionForm({ ...criterionForm, name: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Input
                placeholder="Brief description of what to evaluate"
                value={criterionForm.description}
                onChange={(e) =>
                  setCriterionForm({ ...criterionForm, description: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Weight</Label>
                <Input
                  type="number"
                  min="0.1"
                  max="10"
                  step="0.1"
                  value={criterionForm.weight}
                  onChange={(e) =>
                    setCriterionForm({
                      ...criterionForm,
                      weight: parseFloat(e.target.value) || 1,
                    })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Higher weight = more impact on overall score
                </p>
              </div>
              <div className="space-y-2">
                <Label>Max Score</Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={criterionForm.maxScore}
                  onChange={(e) =>
                    setCriterionForm({
                      ...criterionForm,
                      maxScore: parseInt(e.target.value) || 5,
                    })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Score range: 0 to max
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label>Enabled</Label>
              <Switch
                checked={criterionForm.enabled}
                onCheckedChange={(enabled) =>
                  setCriterionForm({ ...criterionForm, enabled })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCriterionModal(false)}>
              Cancel
            </Button>
            <Button onClick={saveCriterion} disabled={saving || !criterionForm.name}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {editingCriterion ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Phrase Modal */}
      <Dialog open={phraseModal} onOpenChange={setPhraseModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingPhrase ? "Edit Compliance Phrase" : "Add Compliance Phrase"}
            </DialogTitle>
            <DialogDescription>
              Define a phrase that should be detected in call transcriptions
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Phrase</Label>
              <Input
                placeholder='e.g., "My name is", "Is there anything else"'
                value={phraseForm.phrase}
                onChange={(e) =>
                  setPhraseForm({ ...phraseForm, phrase: e.target.value })
                }
              />
              <p className="text-xs text-muted-foreground">
                The system will search for this phrase in the transcription
              </p>
            </div>
            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Input
                placeholder="Why this phrase is important"
                value={phraseForm.description}
                onChange={(e) =>
                  setPhraseForm({ ...phraseForm, description: e.target.value })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Required</Label>
                <p className="text-xs text-muted-foreground">
                  Required phrases affect compliance score
                </p>
              </div>
              <Switch
                checked={phraseForm.required}
                onCheckedChange={(required) =>
                  setPhraseForm({ ...phraseForm, required })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Enabled</Label>
              <Switch
                checked={phraseForm.enabled}
                onCheckedChange={(enabled) =>
                  setPhraseForm({ ...phraseForm, enabled })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPhraseModal(false)}>
              Cancel
            </Button>
            <Button onClick={savePhrase} disabled={saving || !phraseForm.phrase}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {editingPhrase ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

