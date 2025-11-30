"use client"

import { memo } from "react"
import { NodeProps, Handle, Position } from "reactflow"
import { Phone } from "lucide-react"
import { cn } from "@/lib/utils"
import type { InboundNumberNodeData } from "./index"

function InboundNumberNode({ data, selected }: NodeProps<InboundNumberNodeData>) {
  return (
    <div
      className={cn(
        "relative min-w-[220px] rounded-lg border-2 shadow-xl transition-all",
        "bg-emerald-900/50",
        selected ? "border-emerald-400" : "border-emerald-500/50",
        data.isActive && "ring-2 ring-green-400 ring-offset-2 ring-offset-slate-900"
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-700/50">
        <div className="p-1.5 rounded bg-emerald-500">
          <Phone className="w-4 h-4 text-white" />
        </div>
        <span className="text-sm font-medium text-emerald-400">Inbound Number</span>
        {data.isActive && (
          <div className="ml-auto flex items-center gap-1">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
            <span className="text-xs text-green-400">Live</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="px-3 py-2 text-slate-300 text-sm">
        {data.phoneNumber ? (
          <div className="space-y-1">
            <div className="font-mono text-base text-emerald-300">{data.phoneNumber}</div>
            {data.name && <div className="text-xs text-slate-400">{data.name}</div>}
          </div>
        ) : (
          <div className="text-slate-500 italic">Select a phone number</div>
        )}
      </div>

      {/* Output handle only - entry point */}
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-emerald-400 !border-2 !border-emerald-600"
      />
    </div>
  )
}

export default memo(InboundNumberNode)
