"use client"

import { useState, useEffect } from "react"
import { Phone, PhoneOff, Headphones, MessageSquare, Radio, User, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useCallEvents, type ActiveCall } from "@/hooks/use-call-events"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

interface LiveCallOverlayProps {
  flowId: string
  enabled: boolean
  onNodeHighlight?: (nodeId: string | null) => void
}

export function LiveCallOverlay({ flowId, enabled, onNodeHighlight }: LiveCallOverlayProps) {
  const { activeCalls, isConnected } = useCallEvents({
    flowId,
    enabled,
    onEvent: (event) => {
      // Flash the current node when call moves
      if (event.currentNodeId) {
        onNodeHighlight?.(event.currentNodeId)
        setTimeout(() => onNodeHighlight?.(null), 2000)
      }
    },
  })

  const [selectedCall, setSelectedCall] = useState<string | null>(null)

  // Format duration
  const formatDuration = (startTime: string) => {
    const start = new Date(startTime)
    const now = new Date()
    const seconds = Math.floor((now.getTime() - start.getTime()) / 1000)
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  // Update durations every second
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const interval = setInterval(() => setTick((t) => t + 1), 1000)
    return () => clearInterval(interval)
  }, [enabled])

  // Call control handlers
  const handleListen = async (uuid: string) => {
    try {
      const res = await fetch(`/api/freeswitch/calls/${uuid}/listen`, {
        method: "POST",
      })
      if (res.ok) {
        toast.success("Started listening to call")
      } else {
        toast.error("Failed to listen to call")
      }
    } catch {
      toast.error("Failed to listen to call")
    }
  }

  const handleWhisper = async (uuid: string) => {
    try {
      const res = await fetch(`/api/freeswitch/calls/${uuid}/whisper`, {
        method: "POST",
      })
      if (res.ok) {
        toast.success("Whisper mode enabled")
      } else {
        toast.error("Failed to enable whisper")
      }
    } catch {
      toast.error("Failed to enable whisper")
    }
  }

  const handleBarge = async (uuid: string) => {
    try {
      const res = await fetch(`/api/freeswitch/calls/${uuid}/barge`, {
        method: "POST",
      })
      if (res.ok) {
        toast.success("Barged into call")
      } else {
        toast.error("Failed to barge into call")
      }
    } catch {
      toast.error("Failed to barge into call")
    }
  }

  const handleHangup = async (uuid: string) => {
    try {
      const res = await fetch(`/api/freeswitch/calls/${uuid}/hangup`, {
        method: "POST",
      })
      if (res.ok) {
        toast.success("Call ended")
      } else {
        toast.error("Failed to hang up call")
      }
    } catch {
      toast.error("Failed to hang up call")
    }
  }

  if (!enabled) return null

  return (
    <div className="absolute top-4 left-4 z-20 w-80">
      <Card className="bg-slate-900/95 border-slate-700 shadow-xl backdrop-blur">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Radio
                className={cn(
                  "h-4 w-4",
                  isConnected ? "text-green-400 animate-pulse" : "text-red-400"
                )}
              />
              <span className="text-white">Live Calls</span>
            </div>
            <Badge variant={isConnected ? "default" : "destructive"} className="text-xs">
              {isConnected ? "Connected" : "Disconnected"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          {activeCalls.length === 0 ? (
            <div className="text-center py-6 text-slate-400 text-sm">
              <Phone className="h-8 w-8 mx-auto mb-2 opacity-50" />
              No active calls
            </div>
          ) : (
            <ScrollArea className="h-[300px] pr-2">
              <div className="space-y-2">
                {activeCalls.map((call) => (
                  <CallCard
                    key={call.uuid}
                    call={call}
                    isSelected={selectedCall === call.uuid}
                    onSelect={() => setSelectedCall(call.uuid)}
                    onNodeClick={() => onNodeHighlight?.(call.currentNodeId)}
                    formatDuration={formatDuration}
                    onListen={() => handleListen(call.uuid)}
                    onWhisper={() => handleWhisper(call.uuid)}
                    onBarge={() => handleBarge(call.uuid)}
                    onHangup={() => handleHangup(call.uuid)}
                  />
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

interface CallCardProps {
  call: ActiveCall
  isSelected: boolean
  onSelect: () => void
  onNodeClick: () => void
  formatDuration: (startTime: string) => string
  onListen: () => void
  onWhisper: () => void
  onBarge: () => void
  onHangup: () => void
}

function CallCard({
  call,
  isSelected,
  onSelect,
  onNodeClick,
  formatDuration,
  onListen,
  onWhisper,
  onBarge,
  onHangup,
}: CallCardProps) {
  const stateColors: Record<string, string> = {
    RINGING: "bg-yellow-500",
    ANSWERED: "bg-green-500",
    BRIDGED: "bg-blue-500",
    HANGUP: "bg-red-500",
  }

  return (
    <TooltipProvider>
      <div
        className={cn(
          "rounded-lg border p-3 cursor-pointer transition-all",
          isSelected
            ? "border-indigo-500 bg-slate-800"
            : "border-slate-700 bg-slate-800/50 hover:bg-slate-800"
        )}
        onClick={onSelect}
      >
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className={cn("w-2 h-2 rounded-full", stateColors[call.state] || "bg-gray-500")} />
            <span className="text-xs font-medium text-slate-300">{call.state}</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-400">
            <Clock className="h-3 w-3" />
            {formatDuration(call.startTime)}
          </div>
        </div>

        <div className="space-y-1 mb-3">
          <div className="flex items-center gap-2 text-sm">
            <User className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-white truncate">
              {call.callerIdName || call.callerIdNumber || "Unknown"}
            </span>
          </div>
          {call.callerIdNumber && call.callerIdName && (
            <p className="text-xs text-slate-400 ml-5">{call.callerIdNumber}</p>
          )}
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Phone className="h-3 w-3" />
            <span>→ {call.destinationNumber}</span>
          </div>
        </div>

        {call.currentNodeId && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onNodeClick()
            }}
            className="text-xs text-indigo-400 hover:text-indigo-300 mb-2 flex items-center gap-1"
          >
            <span>Current node: {call.currentNodeId.substring(0, 8)}...</span>
          </button>
        )}

        {isSelected && (
          <div className="flex items-center gap-1 pt-2 border-t border-slate-700">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    onListen()
                  }}
                >
                  <Headphones className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Listen</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    onWhisper()
                  }}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Whisper</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    onBarge()
                  }}
                >
                  <Phone className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Barge</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-red-400 hover:text-red-300 hover:bg-red-900/50"
                  onClick={(e) => {
                    e.stopPropagation()
                    onHangup()
                  }}
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Hangup</TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </TooltipProvider>
  )
}

