"use client"

import { memo, ReactNode } from "react"
import { Handle, Position, NodeProps } from "reactflow"
import { cn } from "@/lib/utils"

interface BaseNodeProps {
  children: ReactNode
  icon: ReactNode
  label: string
  color: "emerald" | "blue" | "purple" | "orange" | "red" | "cyan"
  selected?: boolean
  isLive?: boolean
  isActive?: boolean
  handles?: {
    inputs?: { id: string; label?: string; position?: Position }[]
    outputs?: { id: string; label?: string; position?: Position; color?: string }[]
  }
}

const colorStyles = {
  emerald: {
    bg: "bg-emerald-900/50",
    border: "border-emerald-500/50",
    activeBorder: "border-emerald-400",
    icon: "bg-emerald-500",
    text: "text-emerald-400",
  },
  blue: {
    bg: "bg-blue-900/50",
    border: "border-blue-500/50",
    activeBorder: "border-blue-400",
    icon: "bg-blue-500",
    text: "text-blue-400",
  },
  purple: {
    bg: "bg-purple-900/50",
    border: "border-purple-500/50",
    activeBorder: "border-purple-400",
    icon: "bg-purple-500",
    text: "text-purple-400",
  },
  orange: {
    bg: "bg-orange-900/50",
    border: "border-orange-500/50",
    activeBorder: "border-orange-400",
    icon: "bg-orange-500",
    text: "text-orange-400",
  },
  red: {
    bg: "bg-red-900/50",
    border: "border-red-500/50",
    activeBorder: "border-red-400",
    icon: "bg-red-500",
    text: "text-red-400",
  },
  cyan: {
    bg: "bg-cyan-900/50",
    border: "border-cyan-500/50",
    activeBorder: "border-cyan-400",
    icon: "bg-cyan-500",
    text: "text-cyan-400",
  },
}

export function BaseNode({
  children,
  icon,
  label,
  color,
  selected,
  isLive,
  isActive,
  handles,
}: BaseNodeProps) {
  const styles = colorStyles[color]

  return (
    <div
      className={cn(
        "relative min-w-[200px] rounded-lg border-2 shadow-xl transition-all",
        styles.bg,
        selected ? styles.activeBorder : styles.border,
        isActive && "ring-2 ring-green-400 ring-offset-2 ring-offset-slate-900",
        isLive && !isActive && "ring-1 ring-slate-500"
      )}
    >
      {/* Default input handle */}
      {!handles?.inputs && (
        <Handle
          type="target"
          position={Position.Left}
          className="!w-3 !h-3 !bg-slate-400 !border-2 !border-slate-600"
        />
      )}

      {/* Custom input handles */}
      {handles?.inputs?.map((input, idx) => (
        <Handle
          key={input.id}
          id={input.id}
          type="target"
          position={input.position || Position.Left}
          className="!w-3 !h-3 !bg-slate-400 !border-2 !border-slate-600"
          style={{
            top: `${20 + idx * 30}%`,
          }}
        />
      ))}

      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-700/50">
        <div className={cn("p-1.5 rounded", styles.icon)}>{icon}</div>
        <span className={cn("text-sm font-medium", styles.text)}>{label}</span>
        {isActive && (
          <div className="ml-auto flex items-center gap-1">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
            <span className="text-xs text-green-400">Live</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="px-3 py-2 text-slate-300 text-sm">{children}</div>

      {/* Default output handle */}
      {!handles?.outputs && (
        <Handle
          type="source"
          position={Position.Right}
          className="!w-3 !h-3 !bg-slate-400 !border-2 !border-slate-600"
        />
      )}

      {/* Custom output handles */}
      {handles?.outputs?.map((output, idx) => (
        <Handle
          key={output.id}
          id={output.id}
          type="source"
          position={output.position || Position.Right}
          className={cn(
            "!w-3 !h-3 !border-2",
            output.color === "green"
              ? "!bg-green-400 !border-green-600"
              : output.color === "red"
              ? "!bg-red-400 !border-red-600"
              : "!bg-slate-400 !border-slate-600"
          )}
          style={{
            top: `${30 + idx * 35}%`,
          }}
        >
          {output.label && (
            <span className="absolute right-4 text-xs text-slate-400 whitespace-nowrap">
              {output.label}
            </span>
          )}
        </Handle>
      ))}
    </div>
  )
}

export default memo(BaseNode)
