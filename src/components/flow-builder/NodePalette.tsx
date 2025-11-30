"use client"

import { memo } from "react"
import {
  Phone,
  User,
  Users,
  Menu,
  Clock,
  Voicemail,
  PhoneOutgoing,
  Volume2,
  Globe,
  GitBranch,
  Timer,
  PhoneOff,
  Disc,
  Variable,
  GripVertical,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { nodeCategories } from "./nodes"

const iconMap: Record<string, React.ElementType> = {
  Phone,
  User,
  Users,
  Menu,
  Clock,
  Voicemail,
  PhoneOutgoing,
  Volume2,
  Globe,
  GitBranch,
  Timer,
  PhoneOff,
  Disc,
  Variable,
}

const colorStyles: Record<string, string> = {
  emerald: "border-emerald-500/50 bg-emerald-900/30 hover:bg-emerald-900/50 text-emerald-400",
  blue: "border-blue-500/50 bg-blue-900/30 hover:bg-blue-900/50 text-blue-400",
  purple: "border-purple-500/50 bg-purple-900/30 hover:bg-purple-900/50 text-purple-400",
}

interface NodePaletteProps {
  onDragStart: (event: React.DragEvent, nodeType: string) => void
}

function NodePalette({ onDragStart }: NodePaletteProps) {
  return (
    <div className="w-64 bg-slate-900 border-r border-slate-700 overflow-y-auto">
      <div className="p-4">
        <h3 className="text-sm font-semibold text-slate-300 mb-4">Components</h3>

        {nodeCategories.map((category) => (
          <div key={category.name} className="mb-6">
            <h4 className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
              {category.name}
            </h4>
            <div className="space-y-2">
              {category.nodes.map((node) => {
                const Icon = iconMap[node.icon]
                return (
                  <div
                    key={node.type}
                    draggable
                    onDragStart={(e) => onDragStart(e, node.type)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-lg border cursor-grab",
                      "transition-all duration-150",
                      colorStyles[category.color]
                    )}
                  >
                    <GripVertical className="w-4 h-4 text-slate-500" />
                    {Icon && <Icon className="w-4 h-4" />}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{node.label}</div>
                      <div className="text-xs text-slate-500 truncate">{node.description}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default memo(NodePalette)
