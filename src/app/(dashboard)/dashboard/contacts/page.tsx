"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useSession } from "next-auth/react"
import { useSearchParams } from "next/navigation"
import {
  Users,
  Plus,
  Search,
  Trash2,
  Pencil,
  Phone,
  Mail,
  Building,
  Download,
  Upload,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  User,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  CheckCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { toast } from "sonner"

interface Contact {
  id: string
  firstName: string
  lastName: string | null
  company: string | null
  phoneNumber: string
  phoneAlt: string | null
  email: string | null
  notes: string | null
  source: string
  createdAt: string
  updatedAt: string
}

interface ContactSettings {
  callerIdLookupEnabled: boolean
  stats: {
    manual: number
    microsoft365: number
    csv: number
    total: number
  }
}

interface M365Status {
  connected: boolean
  userEmail?: string
  lastSyncAt?: string
  syncEnabled?: boolean
  tokenExpired?: boolean
}

export default function ContactsPage() {
  const { data: session } = useSession()
  const searchParams = useSearchParams()
  
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [sourceFilter, setSourceFilter] = useState<string>("all")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalContacts, setTotalContacts] = useState(0)
  
  // Settings state
  const [settings, setSettings] = useState<ContactSettings | null>(null)
  const [settingsLoading, setSettingsLoading] = useState(true)
  
  // M365 state
  const [m365Status, setM365Status] = useState<M365Status | null>(null)
  const [m365Loading, setM365Loading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  
  // Modal states
  const [showAddModal, setShowAddModal] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [editingContact, setEditingContact] = useState<Contact | null>(null)
  const [saving, setSaving] = useState(false)
  
  // Form state
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    company: "",
    phoneNumber: "",
    phoneAlt: "",
    email: "",
    notes: "",
  })
  
  // File input ref
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importing, setImporting] = useState(false)

  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "superadmin"

  // Fetch contacts
  const fetchContacts = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "25",
        ...(search && { search }),
        ...(sourceFilter !== "all" && { source: sourceFilter }),
      })
      
      const res = await fetch(`/api/contacts?${params}`)
      if (!res.ok) throw new Error("Failed to fetch contacts")
      
      const data = await res.json()
      setContacts(data.contacts)
      setTotalPages(data.pagination.pages)
      setTotalContacts(data.pagination.total)
    } catch (error) {
      toast.error("Failed to load contacts")
    } finally {
      setLoading(false)
    }
  }, [page, search, sourceFilter])

  // Fetch settings
  const fetchSettings = async () => {
    try {
      const res = await fetch("/api/contacts/settings")
      if (!res.ok) throw new Error("Failed to fetch settings")
      const data = await res.json()
      setSettings(data)
    } catch (error) {
      console.error("Settings fetch error:", error)
    } finally {
      setSettingsLoading(false)
    }
  }

  // Fetch M365 status
  const fetchM365Status = async () => {
    try {
      const res = await fetch("/api/microsoft365")
      if (!res.ok) throw new Error("Failed to fetch M365 status")
      const data = await res.json()
      setM365Status(data)
    } catch (error) {
      console.error("M365 status error:", error)
    }
  }

  useEffect(() => {
    fetchContacts()
  }, [fetchContacts])

  useEffect(() => {
    fetchSettings()
    fetchM365Status()
  }, [])

  // Handle M365 callback messages
  useEffect(() => {
    const ms365 = searchParams.get("ms365")
    if (ms365 === "connected") {
      toast.success("Microsoft 365 connected successfully!")
      fetchM365Status()
    } else if (ms365 === "error") {
      const message = searchParams.get("message")
      toast.error(message || "Failed to connect Microsoft 365")
    }
  }, [searchParams])

  // Toggle caller ID lookup
  const toggleCallerIdLookup = async () => {
    if (!settings) return
    try {
      const res = await fetch("/api/contacts/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callerIdLookupEnabled: !settings.callerIdLookupEnabled }),
      })
      if (!res.ok) throw new Error("Failed to update settings")
      setSettings({ ...settings, callerIdLookupEnabled: !settings.callerIdLookupEnabled })
      toast.success(`Caller ID Lookup ${!settings.callerIdLookupEnabled ? "enabled" : "disabled"}`)
    } catch (error) {
      toast.error("Failed to update settings")
    }
  }

  // Connect M365
  const connectM365 = async () => {
    try {
      setM365Loading(true)
      const res = await fetch("/api/microsoft365", { method: "POST" })
      if (!res.ok) throw new Error("Failed to initiate auth")
      const data = await res.json()
      window.location.href = data.authUrl
    } catch (error) {
      toast.error("Failed to connect Microsoft 365")
      setM365Loading(false)
    }
  }

  // Disconnect M365
  const disconnectM365 = async () => {
    if (!confirm("Disconnect Microsoft 365? Synced contacts will remain.")) return
    try {
      setM365Loading(true)
      const res = await fetch("/api/microsoft365", { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to disconnect")
      setM365Status({ connected: false })
      toast.success("Microsoft 365 disconnected")
    } catch (error) {
      toast.error("Failed to disconnect")
    } finally {
      setM365Loading(false)
    }
  }

  // Sync M365 contacts
  const syncM365Contacts = async () => {
    try {
      setSyncing(true)
      const res = await fetch("/api/microsoft365/sync", { method: "POST" })
      if (!res.ok) throw new Error("Failed to sync")
      const data = await res.json()
      toast.success(`Synced ${data.created} new, ${data.updated} updated contacts`)
      fetchContacts()
      fetchSettings()
      fetchM365Status()
    } catch (error) {
      toast.error("Failed to sync contacts")
    } finally {
      setSyncing(false)
    }
  }

  // Save contact
  const saveContact = async () => {
    if (!form.firstName || !form.phoneNumber) {
      toast.error("First name and phone number are required")
      return
    }
    
    try {
      setSaving(true)
      const url = editingContact ? `/api/contacts/${editingContact.id}` : "/api/contacts"
      const method = editingContact ? "PATCH" : "POST"
      
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      
      if (!res.ok) throw new Error("Failed to save contact")
      
      toast.success(editingContact ? "Contact updated" : "Contact created")
      setShowAddModal(false)
      setEditingContact(null)
      resetForm()
      fetchContacts()
      fetchSettings()
    } catch (error) {
      toast.error("Failed to save contact")
    } finally {
      setSaving(false)
    }
  }

  // Delete contact
  const deleteContact = async (contact: Contact) => {
    if (!confirm(`Delete ${contact.firstName} ${contact.lastName || ""}?`)) return
    
    try {
      const res = await fetch(`/api/contacts/${contact.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete")
      toast.success("Contact deleted")
      fetchContacts()
      fetchSettings()
    } catch (error) {
      toast.error("Failed to delete contact")
    }
  }

  // Edit contact
  const openEditModal = (contact: Contact) => {
    setEditingContact(contact)
    setForm({
      firstName: contact.firstName,
      lastName: contact.lastName || "",
      company: contact.company || "",
      phoneNumber: contact.phoneNumber,
      phoneAlt: contact.phoneAlt || "",
      email: contact.email || "",
      notes: contact.notes || "",
    })
    setShowAddModal(true)
  }

  // Reset form
  const resetForm = () => {
    setForm({
      firstName: "",
      lastName: "",
      company: "",
      phoneNumber: "",
      phoneAlt: "",
      email: "",
      notes: "",
    })
  }

  // Download template
  const downloadTemplate = () => {
    window.location.href = "/api/contacts/template"
  }

  // Export contacts
  const exportContacts = () => {
    const params = sourceFilter !== "all" ? `?source=${sourceFilter}` : ""
    window.location.href = `/api/contacts/export${params}`
  }

  // Handle file select
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setImportFile(file)
    }
  }

  // Import contacts from CSV
  const importContacts = async () => {
    if (!importFile) return
    
    try {
      setImporting(true)
      const text = await importFile.text()
      const lines = text.split("\n").map(line => line.trim()).filter(Boolean)
      
      if (lines.length < 2) {
        toast.error("CSV file must have headers and at least one row")
        return
      }
      
      // Parse CSV
      const headers = lines[0].split(",").map(h => h.trim().toLowerCase())
      const contacts = lines.slice(1).map(line => {
        const values = parseCSVLine(line)
        const contact: any = {}
        headers.forEach((header, i) => {
          if (header === "firstname") contact.firstName = values[i]
          else if (header === "lastname") contact.lastName = values[i]
          else if (header === "company") contact.company = values[i]
          else if (header === "phonenumber") contact.phoneNumber = values[i]
          else if (header === "phonealt") contact.phoneAlt = values[i]
          else if (header === "email") contact.email = values[i]
          else if (header === "notes") contact.notes = values[i]
        })
        return contact
      })
      
      // Send to API
      const res = await fetch("/api/contacts/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contacts }),
      })
      
      if (!res.ok) throw new Error("Failed to import")
      const data = await res.json()
      
      toast.success(`Imported ${data.created} contacts (${data.skipped} skipped)`)
      setShowImportModal(false)
      setImportFile(null)
      fetchContacts()
      fetchSettings()
    } catch (error) {
      toast.error("Failed to import contacts")
    } finally {
      setImporting(false)
    }
  }

  // Parse CSV line (handles quoted values)
  const parseCSVLine = (line: string): string[] => {
    const result: string[] = []
    let current = ""
    let inQuotes = false
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (char === "," && !inQuotes) {
        result.push(current.trim())
        current = ""
      } else {
        current += char
      }
    }
    result.push(current.trim())
    return result
  }

  const getSourceBadge = (source: string) => {
    switch (source) {
      case "manual":
        return <Badge variant="secondary"><User className="w-3 h-3 mr-1" /> Manual</Badge>
      case "microsoft365":
        return <Badge variant="outline" className="text-blue-600 border-blue-300"><Cloud className="w-3 h-3 mr-1" /> M365</Badge>
      case "csv":
        return <Badge variant="outline" className="text-green-600 border-green-300"><FileSpreadsheet className="w-3 h-3 mr-1" /> CSV</Badge>
      default:
        return <Badge variant="secondary">{source}</Badge>
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Users className="w-7 h-7" />
            Contacts
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage your contact directory for caller ID lookup
          </p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={downloadTemplate}>
              <Download className="w-4 h-4 mr-2" />
              Template
            </Button>
            <Button variant="outline" onClick={() => setShowImportModal(true)}>
              <Upload className="w-4 h-4 mr-2" />
              Import
            </Button>
            <Button variant="outline" onClick={exportContacts}>
              <FileSpreadsheet className="w-4 h-4 mr-2" />
              Export
            </Button>
            <Button onClick={() => { resetForm(); setEditingContact(null); setShowAddModal(true) }}>
              <Plus className="w-4 h-4 mr-2" />
              Add Contact
            </Button>
          </div>
        )}
      </div>

      {/* Settings Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Caller ID Lookup Card */}
        <Card className="bg-slate-800/50 border-slate-700">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Phone className="w-5 h-5 text-emerald-400" />
              Caller ID Lookup
            </CardTitle>
            <CardDescription>
              Show contact names on inbound calls to VoIP devices
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-400">
                {settings?.callerIdLookupEnabled
                  ? "Enabled - Contacts will show on caller ID"
                  : "Disabled - Only phone numbers will show"}
              </div>
              {isAdmin && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={toggleCallerIdLookup}
                  disabled={settingsLoading}
                >
                  {settings?.callerIdLookupEnabled ? (
                    <ToggleRight className="w-8 h-8 text-emerald-400" />
                  ) : (
                    <ToggleLeft className="w-8 h-8 text-slate-500" />
                  )}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Microsoft 365 Card */}
        <Card className="bg-slate-800/50 border-slate-700">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Cloud className="w-5 h-5 text-blue-400" />
              Microsoft 365
            </CardTitle>
            <CardDescription>
              Import contacts from your Microsoft 365 account
            </CardDescription>
          </CardHeader>
          <CardContent>
            {m365Status?.connected ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <span className="text-slate-300">Connected as {m365Status.userEmail}</span>
                </div>
                {m365Status.lastSyncAt && (
                  <p className="text-xs text-slate-500">
                    Last synced: {new Date(m365Status.lastSyncAt).toLocaleString()}
                  </p>
                )}
                {isAdmin && (
                  <div className="flex gap-2 mt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={syncM365Contacts}
                      disabled={syncing}
                    >
                      {syncing ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4 mr-2" />
                      )}
                      Sync Now
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={disconnectM365}
                      disabled={m365Loading}
                    >
                      <CloudOff className="w-4 h-4 mr-2" />
                      Disconnect
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <AlertCircle className="w-4 h-4" />
                  Not connected
                </div>
                {isAdmin && (
                  <Button
                    size="sm"
                    onClick={connectM365}
                    disabled={m365Loading}
                  >
                    {m365Loading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Cloud className="w-4 h-4 mr-2" />
                    )}
                    Connect Microsoft 365
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Stats */}
      {settings && (
        <div className="flex gap-4 text-sm">
          <div className="px-3 py-1.5 rounded-md bg-slate-800 text-slate-300">
            Total: <span className="font-semibold text-white">{settings.stats.total}</span>
          </div>
          {settings.stats.manual > 0 && (
            <div className="px-3 py-1.5 rounded-md bg-slate-800/50 text-slate-400">
              Manual: {settings.stats.manual}
            </div>
          )}
          {settings.stats.microsoft365 > 0 && (
            <div className="px-3 py-1.5 rounded-md bg-blue-900/30 text-blue-400">
              M365: {settings.stats.microsoft365}
            </div>
          )}
          {settings.stats.csv > 0 && (
            <div className="px-3 py-1.5 rounded-md bg-green-900/30 text-green-400">
              CSV: {settings.stats.csv}
            </div>
          )}
        </div>
      )}

      {/* Search and Filters */}
      <div className="flex gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Search contacts..."
            className="pl-10 bg-slate-800 border-slate-700"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
        <Select value={sourceFilter} onValueChange={(v) => { setSourceFilter(v); setPage(1) }}>
          <SelectTrigger className="w-40 bg-slate-800 border-slate-700">
            <SelectValue placeholder="Filter by source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="manual">Manual</SelectItem>
            <SelectItem value="microsoft365">Microsoft 365</SelectItem>
            <SelectItem value="csv">CSV Import</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Contacts Table */}
      <Card className="bg-slate-800/50 border-slate-700">
        <Table>
          <TableHeader>
            <TableRow className="border-slate-700 hover:bg-transparent">
              <TableHead className="text-slate-400">Name</TableHead>
              <TableHead className="text-slate-400">Phone</TableHead>
              <TableHead className="text-slate-400">Email</TableHead>
              <TableHead className="text-slate-400">Company</TableHead>
              <TableHead className="text-slate-400">Source</TableHead>
              {isAdmin && <TableHead className="text-slate-400 text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-500" />
                </TableCell>
              </TableRow>
            ) : contacts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                  No contacts found
                </TableCell>
              </TableRow>
            ) : (
              contacts.map((contact) => (
                <TableRow key={contact.id} className="border-slate-700">
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-sm font-medium">
                        {contact.firstName[0]}{contact.lastName?.[0] || ""}
                      </div>
                      <div>
                        <div className="font-medium text-white">
                          {contact.firstName} {contact.lastName}
                        </div>
                        {contact.notes && (
                          <div className="text-xs text-slate-500 truncate max-w-[200px]">
                            {contact.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <Phone className="w-3.5 h-3.5 text-slate-500" />
                        {contact.phoneNumber}
                      </div>
                      {contact.phoneAlt && (
                        <div className="flex items-center gap-1.5 text-sm text-slate-500">
                          <Phone className="w-3 h-3" />
                          {contact.phoneAlt}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {contact.email ? (
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <Mail className="w-3.5 h-3.5" />
                        {contact.email}
                      </div>
                    ) : (
                      <span className="text-slate-600">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {contact.company ? (
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <Building className="w-3.5 h-3.5" />
                        {contact.company}
                      </div>
                    ) : (
                      <span className="text-slate-600">-</span>
                    )}
                  </TableCell>
                  <TableCell>{getSourceBadge(contact.source)}</TableCell>
                  {isAdmin && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(contact)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteContact(contact)}
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-400">
            Showing {(page - 1) * 25 + 1} to {Math.min(page * 25, totalContacts)} of {totalContacts} contacts
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="px-3 py-1.5 text-sm text-slate-400">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page === totalPages}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Dialog open={showAddModal} onOpenChange={(open) => { setShowAddModal(open); if (!open) setEditingContact(null) }}>
        <DialogContent className="bg-slate-900 border-slate-700">
          <DialogHeader>
            <DialogTitle>{editingContact ? "Edit Contact" : "Add Contact"}</DialogTitle>
            <DialogDescription>
              {editingContact ? "Update contact details" : "Create a new contact for caller ID lookup"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name *</Label>
                <Input
                  id="firstName"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  className="bg-slate-800 border-slate-700"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  className="bg-slate-800 border-slate-700"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="company">Company</Label>
              <Input
                id="company"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="bg-slate-800 border-slate-700"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phoneNumber">Phone Number *</Label>
                <Input
                  id="phoneNumber"
                  value={form.phoneNumber}
                  onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                  placeholder="+441234567890"
                  className="bg-slate-800 border-slate-700"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phoneAlt">Alternative Phone</Label>
                <Input
                  id="phoneAlt"
                  value={form.phoneAlt}
                  onChange={(e) => setForm({ ...form, phoneAlt: e.target.value })}
                  className="bg-slate-800 border-slate-700"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="bg-slate-800 border-slate-700"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="bg-slate-800 border-slate-700"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button onClick={saveContact} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingContact ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Modal */}
      <Dialog open={showImportModal} onOpenChange={setShowImportModal}>
        <DialogContent className="bg-slate-900 border-slate-700">
          <DialogHeader>
            <DialogTitle>Import Contacts</DialogTitle>
            <DialogDescription>
              Upload a CSV file with your contacts. Download the template for the correct format.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 rounded-lg border border-dashed border-slate-600 text-center">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
              />
              {importFile ? (
                <div className="space-y-2">
                  <FileSpreadsheet className="w-10 h-10 mx-auto text-emerald-400" />
                  <p className="text-white font-medium">{importFile.name}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { setImportFile(null); if (fileInputRef.current) fileInputRef.current.value = "" }}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <Upload className="w-10 h-10 mx-auto text-slate-500" />
                  <p className="text-slate-400">Click to select a CSV file</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Select File
                  </Button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <AlertCircle className="w-4 h-4" />
              Duplicate phone numbers will be skipped
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={downloadTemplate}>
              <Download className="w-4 h-4 mr-2" />
              Download Template
            </Button>
            <Button onClick={importContacts} disabled={!importFile || importing}>
              {importing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Import Contacts
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

