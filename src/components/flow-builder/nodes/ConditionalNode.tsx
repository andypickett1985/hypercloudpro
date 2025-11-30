"use client"

import { memo } from "react"
import { NodeProps, Handle, Position } from "reactflow"
import { GitBranch } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ConditionalNodeData } from "./index"

function ConditionalNode({ data, selected }: NodeProps<ConditionalNodeData>) {
  const conditionLabels: Record<string, string> = {
    caller_id: "Caller ID",
    variable: "Variable",
    time: "Time",
  }

  const operatorLabels: Record<string, string> = {
    equals: "=",
    contains: "contains",
    starts_with: "starts with",
    regex: "matches",
  }

  return (
    <div
      className={cn(
        "relative min-w-[220px] rounded-lg border-2 shadow-xl transition-all",
        "bg-purple-900/50",
        selected ? "border-purple-400" : "border-purple-500/50",
        data.isActive && "ring-2 ring-green-400 ring-offset-2 ring-offset-slate-900"
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-3 !h-3 !bg-slate-400 !border-2 !border-slate-600"
      />

      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-700/50">
        <div className="p-1.5 rounded bg-purple-500">
          <GitBranch className="w-4 h-4 text-white" />
        </div>
        <span className="text-sm font-medium text-purple-400">Conditional</span>
        {data.isActive && (
          <div className="ml-auto flex items-center gap-1">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="px-3 py-2 text-slate-300 text-sm">
        {data.conditionType ? (
          <div className="space-y-1">
            <div className="text-purple-300">
              {conditionLabels[data.conditionType] || data.conditionType}
            </div>
            <div className="text-xs text-slate-400">
              {operatorLabels[data.operator || "equals"]} "{data.value}"
            </div>
          </div>
        ) : (
          <div className="text-slate-500 italic">Configure condition</div>
        )}
      </div>

      {/* Two output handles: True and False */}
      <Handle
        id="true"
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-green-400 !border-2 !border-green-600"
        style={{ top: "35%" }}
      />
      <span className="absolute right-4 top-[30%] text-xs text-green-400">True</span>

      <Handle
        id="false"
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-red-400 !border-2 !border-red-600"
        style={{ top: "65%" }}
      />
      <span className="absolute right-4 top-[60%] text-xs text-red-400">False</span>
    </div>
  )
}

export default memo(ConditionalNode)
