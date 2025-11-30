"use client"

import { memo } from "react"
import { NodeProps, Handle, Position } from "reactflow"
import { PhoneOff } from "lucide-react"
import { cn } from "@/lib/utils"
import type { HangupNodeData } from "./index"

function HangupNode({ data, selected }: NodeProps<HangupNodeData>) {
  return (
    <div
      className={cn(
        "relative min-w-[160px] rounded-lg border-2 shadow-xl transition-all",
        "bg-red-900/50",
        selected ? "border-red-400" : "border-red-500/50",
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
        <div className="p-1.5 rounded bg-red-500">
          <PhoneOff className="w-4 h-4 text-white" />
        </div>
        <span className="text-sm font-medium text-red-400">Hangup</span>
      </div>

      {/* Content */}
      <div className="px-3 py-2 text-slate-300 text-sm">
        {data.playMessage ? (
          <div className="text-red-300 text-xs">Play message before hangup</div>
        ) : (
          <div className="text-slate-500 text-xs">End call immediately</div>
        )}
      </div>

      {/* No output - terminal node */}
    </div>
  )
}

export default memo(HangupNode)
