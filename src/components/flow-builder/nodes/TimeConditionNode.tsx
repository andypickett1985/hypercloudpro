"use client"

import { memo } from "react"
import { NodeProps, Handle, Position } from "reactflow"
import { Clock, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import type { TimeConditionNodeData } from "./index"

function TimeConditionNode({ data, selected }: NodeProps<TimeConditionNodeData>) {
  return (
    <div
      className={cn(
        "relative min-w-[220px] rounded-lg border-2 shadow-xl transition-all",
        "bg-orange-900/50",
        selected ? "border-orange-400" : "border-orange-500/50",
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
        <div className="p-1.5 rounded bg-orange-500">
          {data.createNew ? (
            <Plus className="w-4 h-4 text-white" />
          ) : (
            <Clock className="w-4 h-4 text-white" />
          )}
        </div>
        <span className="text-sm font-medium text-orange-400">Time Condition</span>
        {data.isActive && (
          <div className="ml-auto flex items-center gap-1">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="px-3 py-2 text-slate-300 text-sm">
        {data.timeConditionName ? (
          <div className="font-medium text-orange-300">{data.timeConditionName}</div>
        ) : (
          <div className="text-slate-500 italic">Select a time condition</div>
        )}
      </div>

      {/* Two output handles: Match and No Match */}
      <Handle
        id="match"
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-green-400 !border-2 !border-green-600"
        style={{ top: "35%" }}
      />
      <span className="absolute right-4 top-[30%] text-xs text-green-400">Match</span>

      <Handle
        id="no-match"
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-red-400 !border-2 !border-red-600"
        style={{ top: "65%" }}
      />
      <span className="absolute right-4 top-[60%] text-xs text-red-400">No Match</span>
    </div>
  )
}

export default memo(TimeConditionNode)
