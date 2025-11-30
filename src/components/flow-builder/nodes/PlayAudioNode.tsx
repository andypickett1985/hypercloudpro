"use client"

import { memo } from "react"
import { NodeProps, Handle, Position } from "reactflow"
import { Volume2, FileAudio, Type } from "lucide-react"
import { cn } from "@/lib/utils"
import type { PlayAudioNodeData } from "./index"

function PlayAudioNode({ data, selected }: NodeProps<PlayAudioNodeData>) {
  return (
    <div
      className={cn(
        "relative min-w-[200px] rounded-lg border-2 shadow-xl transition-all",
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
          <Volume2 className="w-4 h-4 text-white" />
        </div>
        <span className="text-sm font-medium text-purple-400">Play Audio</span>
        {data.isActive && (
          <div className="ml-auto flex items-center gap-1">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="px-3 py-2 text-slate-300 text-sm">
        {data.audioType === "tts" && data.text ? (
          <div className="flex items-start gap-2">
            <Type className="w-4 h-4 text-purple-400 mt-0.5 shrink-0" />
            <span className="text-purple-300 truncate max-w-[150px]">{data.text}</span>
          </div>
        ) : data.audioType === "file" && data.filePath ? (
          <div className="flex items-center gap-2">
            <FileAudio className="w-4 h-4 text-purple-400" />
            <span className="text-purple-300 truncate max-w-[150px]">{data.filePath}</span>
          </div>
        ) : (
          <div className="text-slate-500 italic">Configure audio</div>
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

export default memo(PlayAudioNode)
