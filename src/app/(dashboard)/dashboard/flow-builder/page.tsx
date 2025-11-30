"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import {
  Plus,
  Search,
  MoreHorizontal,
  GitBranch,
  Phone,
  Pencil,
  Trash2,
  Copy,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"

interface CallFlow {
  id: string
  name: string
  description: string | null
  enabled: boolean
  phoneNumbers: { id: string; number: string; name: string | null }[]
  createdAt: string
  updatedAt: string
}

export default function FlowBuilderPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const { toast } = useToast()
  const [flows, setFlows] = useState<CallFlow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selectedFlow, setSelectedFlow] = useState<CallFlow | null>(null)
  const [formData, setFormData] = useState({ name: "", description: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchFlows = async () => {
    try {
      const res = await fetch(`/api/call-flows?search=${encodeURIComponent(search)}`)
      if (!res.ok) throw new Error("Failed to fetch flows")
      const data = await res.json()
      setFlows(data)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load call flows",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFlows()
  }, [search])

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Please enter a flow name",
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch("/api/call-flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description || null,
          tenantId: session?.user?.tenantId,
        }),
      })

      if (!res.ok) throw new Error("Failed to create flow")
      const newFlow = await res.json()
      
      toast({
        title: "Flow created",
        description: "Redirecting to flow editor...",
      })
      
      router.push(`/dashboard/flow-builder/${newFlow.id}`)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create flow",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedFlow) return

    setIsSubmitting(true)
    try {
      const res = await fetch(`/api/call-flows/${selectedFlow.id}`, {
        method: "DELETE",
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to delete flow")
      }

      toast({
        title: "Flow deleted",
        description: "The call flow has been deleted.",
      })
      
      setIsDeleteOpen(false)
      setSelectedFlow(null)
      fetchFlows()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDuplicate = async (flow: CallFlow) => {
    try {
      const res = await fetch(`/api/call-flows/${flow.id}`)
      if (!res.ok) throw new Error("Failed to fetch flow")
      const originalFlow = await res.json()

      const duplicateRes = await fetch("/api/call-flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${flow.name} (Copy)`,
          description: flow.description,
          nodes: originalFlow.nodes,
          edges: originalFlow.edges,
          viewport: originalFlow.viewport,
          tenantId: session?.user?.tenantId,
        }),
      })

      if (!duplicateRes.ok) throw new Error("Failed to duplicate flow")

      toast({
        title: "Flow duplicated",
        description: "The call flow has been duplicated.",
      })
      
      fetchFlows()
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to duplicate flow",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Call Flow Builder
          </h1>
          <p className="text-slate-500 dark:text-slate-400">
            Design visual call routing flows with drag-and-drop
          </p>
        </div>
        <Button onClick={() => {
          setFormData({ name: "", description: "" })
          setIsCreateOpen(true)
        }}>
          <Plus className="w-4 h-4 mr-2" />
          New Flow
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          placeholder="Search flows..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-white dark:bg-slate-900 dark:border-slate-800">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Phone Numbers</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12">
                  <div className="flex items-center justify-center gap-2 text-slate-500">
                    <div className="w-5 h-5 border-2 border-slate-300 border-t-purple-600 rounded-full animate-spin" />
                    Loading...
                  </div>
                </TableCell>
              </TableRow>
            ) : flows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12">
                  <div className="flex flex-col items-center gap-2 text-slate-500">
                    <GitBranch className="w-10 h-10 text-slate-300" />
                    <p>No call flows found</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsCreateOpen(true)}
                    >
                      Create your first flow
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              flows.map((flow) => (
                <TableRow
                  key={flow.id}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                  onClick={() => router.push(`/dashboard/flow-builder/${flow.id}`)}
                >
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-purple-500" />
                      <span className="font-medium">{flow.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-500 max-w-[200px] truncate">
                    {flow.description || "-"}
                  </TableCell>
                  <TableCell>
                    {flow.phoneNumbers.length > 0 ? (
                      <div className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span className="text-sm">
                          {flow.phoneNumbers.length} number{flow.phoneNumbers.length !== 1 && "s"}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={flow.enabled ? "default" : "secondary"}>
                      {flow.enabled ? "Active" : "Disabled"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-slate-500 text-sm">
                    {new Date(flow.updatedAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => router.push(`/dashboard/flow-builder/${flow.id}`)}
                        >
                          <Pencil className="w-4 h-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDuplicate(flow)}>
                          <Copy className="w-4 h-4 mr-2" />
                          Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-red-600"
                          onClick={() => {
                            setSelectedFlow(flow)
                            setIsDeleteOpen(true)
                          }}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Flow</DialogTitle>
            <DialogDescription>
              Create a new call flow to define call routing logic
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Flow Name</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Main Reception Flow"
              />
            </div>
            <div>
              <Label>Description (optional)</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe what this flow does..."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Flow"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Flow</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{selectedFlow?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Flow"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
