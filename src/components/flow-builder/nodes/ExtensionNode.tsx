"use client"

import { memo } from "react"
import { NodeProps, Handle, Position } from "reactflow"
import { User, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ExtensionNodeData } from "./index"

function ExtensionNode({ data, selected }: NodeProps<ExtensionNodeData>) {
  return (
    <div
      className={cn(
        "relative min-w-[200px] rounded-lg border-2 shadow-xl transition-all",
        "bg-blue-900/50",
        selected ? "border-blue-400" : "border-blue-500/50",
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
        <div className="p-1.5 rounded bg-blue-500">
          {data.createNew ? (
            <Plus className="w-4 h-4 text-white" />
          ) : (
            <User className="w-4 h-4 text-white" />
          )}
        </div>
        <span className="text-sm font-medium text-blue-400">
          {data.createNew ? "New Extension" : "Extension"}
        </span>
        {data.isActive && (
          <div className="ml-auto flex items-center gap-1">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="px-3 py-2 text-slate-300 text-sm">
        {data.extensionNumber ? (
          <div className="space-y-1">
            <div className="font-mono text-base text-blue-300">{data.extensionNumber}</div>
            {data.timeout && (
              <div className="text-xs text-slate-400">Timeout: {data.timeout}s</div>
            )}
          </div>
        ) : (
          <div className="text-slate-500 italic">Select an extension</div>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-slate-400 !border-2 !border-slate-600"
      />
    </div>
  )
}

export default memo(ExtensionNode)
