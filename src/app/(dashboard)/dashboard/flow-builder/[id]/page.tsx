"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { ReactFlowProvider } from "reactflow"
import FlowCanvas from "@/components/flow-builder/FlowCanvas"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"

export default function FlowEditorPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const flowId = params.id as string

  const [loading, setLoading] = useState(true)
  const [flowData, setFlowData] = useState<any>(null)
  const [resources, setResources] = useState({
    extensions: [],
    callGroups: [],
    ivrMenus: [],
    timeConditions: [],
    phoneNumbers: [],
  })

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch flow data
        const flowRes = await fetch(`/api/call-flows/${flowId}`)
        if (!flowRes.ok) throw new Error("Failed to fetch flow")
        const flow = await flowRes.json()
        setFlowData(flow)

        // Fetch resources in parallel
        const [extRes, cgRes, ivrRes, tcRes, pnRes] = await Promise.all([
          fetch("/api/extensions").then((r) => r.json()).catch(() => []),
          fetch("/api/call-groups").then((r) => r.json()).catch(() => []),
          fetch("/api/ivr-menus").then((r) => r.json()).catch(() => []),
          fetch("/api/time-conditions").then((r) => r.json()).catch(() => []),
          fetch("/api/phone-numbers").then((r) => r.json()).catch(() => []),
        ])

        setResources({
          extensions: extRes,
          callGroups: cgRes,
          ivrMenus: ivrRes,
          timeConditions: tcRes,
          phoneNumbers: pnRes,
        })
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to load flow data",
          variant: "destructive",
        })
        router.push("/dashboard/flow-builder")
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [flowId, router, toast])

  const handleSave = async (data: {
    name: string
    nodes: any[]
    edges: any[]
    viewport: any
  }) => {
    const res = await fetch(`/api/call-flows/${flowId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      throw new Error("Failed to save flow")
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
          <p className="text-slate-500">Loading flow editor...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-4 px-4 py-2 bg-white dark:bg-slate-900 border-b dark:border-slate-800">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/dashboard/flow-builder")}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Flows
        </Button>
      </div>

      {/* Canvas */}
      <div className="flex-1">
        <ReactFlowProvider>
          <FlowCanvas
            flowId={flowId}
            initialData={flowData ? {
              name: flowData.name,
              nodes: flowData.nodes || [],
              edges: flowData.edges || [],
              viewport: flowData.viewport,
            } : undefined}
            extensions={resources.extensions}
            callGroups={resources.callGroups}
            ivrMenus={resources.ivrMenus}
            timeConditions={resources.timeConditions}
            phoneNumbers={resources.phoneNumbers}
            onSave={handleSave}
          />
        </ReactFlowProvider>
      </div>
    </div>
  )
}
