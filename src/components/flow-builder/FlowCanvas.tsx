"use client"

import { useCallback, useRef, useState, useEffect } from "react"
import ReactFlow, {
  ReactFlowProvider,
  addEdge,
  useNodesState,
  useEdgesState,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  Connection,
  Edge,
  Node,
  ReactFlowInstance,
  Panel,
} from "reactflow"
import "reactflow/dist/style.css"
import { nodeTypes } from "./nodes"
import NodePalette from "./NodePalette"
import NodeSettingsPanel from "./NodeSettingsPanel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Save, Radio, RadioOff, Undo2, Redo2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface FlowCanvasProps {
  flowId: string
  initialData?: {
    name: string
    nodes: Node[]
    edges: Edge[]
    viewport?: { x: number; y: number; zoom: number }
  }
  extensions?: { id: string; extensionNumber: string; name?: string }[]
  callGroups?: { id: string; name: string; extension: string }[]
  ivrMenus?: { id: string; name: string; extension: string }[]
  timeConditions?: { id: string; name: string }[]
  phoneNumbers?: { id: string; number: string; name?: string }[]
  onSave?: (data: { name: string; nodes: Node[]; edges: Edge[]; viewport: any }) => Promise<void>
}

let nodeId = 0
const getNodeId = () => `node_${nodeId++}`

export default function FlowCanvas({
  flowId,
  initialData,
  extensions = [],
  callGroups = [],
  ivrMenus = [],
  timeConditions = [],
  phoneNumbers = [],
  onSave,
}: FlowCanvasProps) {
  const { toast } = useToast()
  const reactFlowWrapper = useRef<HTMLDivElement>(null)
  const [nodes, setNodes, onNodesChange] = useNodesState(initialData?.nodes || [])
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialData?.edges || [])
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance | null>(null)
  const [selectedNode, setSelectedNode] = useState<Node | null>(null)
  const [flowName, setFlowName] = useState(initialData?.name || "Untitled Flow")
  const [isSaving, setIsSaving] = useState(false)
  const [liveMode, setLiveMode] = useState(false)
  const [liveCalls, setLiveCalls] = useState<any[]>([])

  // Connect to ESL stream when live mode is enabled
  useEffect(() => {
    if (!liveMode) return

    const eventSource = new EventSource(`/api/esl/stream?flowId=${flowId}`)

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data)
      setLiveCalls(data.calls || [])

      // Update nodes with active call info
      setNodes((nds) =>
        nds.map((node) => {
          const activeCall = data.calls?.find((c: any) => c.currentNodeId === node.id)
          return {
            ...node,
            data: {
              ...node.data,
              isLive: liveMode,
              isActive: !!activeCall,
            },
          }
        })
      )
    }

    eventSource.onerror = () => {
      console.error("ESL stream connection error")
    }

    return () => {
      eventSource.close()
    }
  }, [liveMode, flowId, setNodes])

  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            type: "smoothstep",
            animated: liveMode,
            style: { stroke: "#6366f1", strokeWidth: 2 },
          },
          eds
        )
      )
    },
    [setEdges, liveMode]
  )

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
  }, [])

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()

      const type = event.dataTransfer.getData("application/reactflow")
      if (!type || !reactFlowInstance) return

      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      })

      const newNode: Node = {
        id: getNodeId(),
        type,
        position,
        data: { label: type, isLive: liveMode },
      }

      setNodes((nds) => nds.concat(newNode))
    },
    [reactFlowInstance, setNodes, liveMode]
  )

  const onDragStart = (event: React.DragEvent, nodeType: string) => {
    event.dataTransfer.setData("application/reactflow", nodeType)
    event.dataTransfer.effectAllowed = "move"
  }

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    setSelectedNode(node)
  }, [])

  const onPaneClick = useCallback(() => {
    setSelectedNode(null)
  }, [])

  const updateNodeData = useCallback(
    (nodeId: string, data: any) => {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === nodeId) {
            return { ...node, data: { ...node.data, ...data } }
          }
          return node
        })
      )
    },
    [setNodes]
  )

  const handleSave = async () => {
    if (!onSave || !reactFlowInstance) return

    setIsSaving(true)
    try {
      await onSave({
        name: flowName,
        nodes,
        edges,
        viewport: reactFlowInstance.getViewport(),
      })
      toast({
        title: "Flow saved",
        description: "Your call flow has been saved successfully.",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save flow. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-slate-950">
      <NodePalette onDragStart={onDragStart} />

      <div className="flex-1 flex flex-col">
        {/* Toolbar */}
        <div className="flex items-center gap-4 px-4 py-2 bg-slate-900 border-b border-slate-700">
          <Input
            value={flowName}
            onChange={(e) => setFlowName(e.target.value)}
            className="w-64 bg-slate-800 border-slate-600 text-slate-200"
            placeholder="Flow name"
          />

          <div className="flex-1" />

          <Button
            variant={liveMode ? "default" : "outline"}
            size="sm"
            onClick={() => setLiveMode(!liveMode)}
            className={liveMode ? "bg-green-600 hover:bg-green-700" : ""}
          >
            {liveMode ? (
              <>
                <Radio className="w-4 h-4 mr-2 animate-pulse" />
                Live Mode
              </>
            ) : (
              <>
                <RadioOff className="w-4 h-4 mr-2" />
                Live Mode
              </>
            )}
          </Button>

          <Button
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
          >
            <Save className="w-4 h-4 mr-2" />
            {isSaving ? "Saving..." : "Save Flow"}
          </Button>
        </div>

        {/* Canvas */}
        <div ref={reactFlowWrapper} className="flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setReactFlowInstance}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            defaultViewport={initialData?.viewport || { x: 0, y: 0, zoom: 1 }}
            fitView={!initialData?.viewport}
            snapToGrid
            snapGrid={[15, 15]}
            className="bg-slate-950"
            defaultEdgeOptions={{
              type: "smoothstep",
              style: { stroke: "#6366f1", strokeWidth: 2 },
            }}
          >
            <Controls className="!bg-slate-800 !border-slate-700 !rounded-lg" />
            <MiniMap
              className="!bg-slate-800 !border-slate-700 !rounded-lg"
              nodeColor={(node) => {
                if (node.data?.isActive) return "#22c55e"
                switch (node.type) {
                  case "inbound-number":
                    return "#10b981"
                  case "time-condition":
                    return "#f97316"
                  case "hangup":
                    return "#ef4444"
                  default:
                    return "#6366f1"
                }
              }}
            />
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1}
              color="#334155"
            />

            {/* Live calls panel */}
            {liveMode && liveCalls.length > 0 && (
              <Panel position="top-right" className="bg-slate-800 rounded-lg p-3 border border-slate-700">
                <h3 className="text-sm font-semibold text-slate-300 mb-2">
                  Active Calls ({liveCalls.length})
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {liveCalls.map((call) => (
                    <div
                      key={call.uuid}
                      className="flex items-center gap-2 text-xs text-slate-400"
                    >
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                      <span className="font-mono">{call.callerIdNumber}</span>
                      <span>→</span>
                      <span>{call.currentNode}</span>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
          </ReactFlow>
        </div>
      </div>

      {selectedNode && (
        <NodeSettingsPanel
          node={selectedNode}
          onClose={() => setSelectedNode(null)}
          onUpdate={updateNodeData}
          extensions={extensions}
          callGroups={callGroups}
          ivrMenus={ivrMenus}
          timeConditions={timeConditions}
          phoneNumbers={phoneNumbers}
        />
      )}
    </div>
  )
}
