"use client"

import { useState, useEffect, useCallback, useRef } from "react"

// Call event types
export interface CallEvent {
  type: string
  uuid: string
  timestamp: string
  callerIdNumber: string | null
  callerIdName: string | null
  destinationNumber: string | null
  direction: "inbound" | "outbound" | "internal"
  state: string | null
  flowId: string | null
  currentNodeId: string | null
  domain: string | null
  tenantId: string | null
  hangupCause: string | null
  bridgeUuid: string | null
  answered: boolean
  duration: number
}

export interface ActiveCall {
  uuid: string
  callerIdNumber: string | null
  callerIdName: string | null
  destinationNumber: string | null
  direction: "inbound" | "outbound" | "internal"
  state: string
  flowId: string | null
  currentNodeId: string | null
  domain: string | null
  tenantId: string | null
  startTime: string
  answerTime: string | null
  bridgeUuid: string | null
}

interface UseCallEventsOptions {
  flowId?: string
  enabled?: boolean
  onEvent?: (event: CallEvent) => void
  onCallCreate?: (call: ActiveCall) => void
  onCallHangup?: (uuid: string) => void
}

interface UseCallEventsReturn {
  activeCalls: ActiveCall[]
  isConnected: boolean
  error: Error | null
  reconnect: () => void
}

export function useCallEvents(options: UseCallEventsOptions = {}): UseCallEventsReturn {
  const { flowId, enabled = true, onEvent, onCallCreate, onCallHangup } = options
  
  const [activeCalls, setActiveCalls] = useState<ActiveCall[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  
  const eventSourceRef = useRef<EventSource | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const reconnectAttempts = useRef(0)

  const connect = useCallback(() => {
    if (!enabled) return

    // Clean up existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }

    // Clear any pending reconnect
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
    }

    // Build URL with optional flowId
    let url = "/api/freeswitch/events/stream"
    if (flowId) {
      url += `?flowId=${encodeURIComponent(flowId)}`
    }

    const eventSource = new EventSource(url)
    eventSourceRef.current = eventSource

    eventSource.onopen = () => {
      setIsConnected(true)
      setError(null)
      reconnectAttempts.current = 0
      console.log("Call events stream connected")
    }

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        
        if (data.type === "init") {
          // Initial list of active calls
          setActiveCalls(data.activeCalls || [])
        } else if (data.type === "call-event") {
          const callEvent = data.event as CallEvent
          
          // Call the event handler if provided
          onEvent?.(callEvent)

          // Update active calls based on event type
          switch (callEvent.type) {
            case "CHANNEL_CREATE":
              const newCall: ActiveCall = {
                uuid: callEvent.uuid,
                callerIdNumber: callEvent.callerIdNumber,
                callerIdName: callEvent.callerIdName,
                destinationNumber: callEvent.destinationNumber,
                direction: callEvent.direction,
                state: "RINGING",
                flowId: callEvent.flowId,
                currentNodeId: callEvent.currentNodeId,
                domain: callEvent.domain,
                tenantId: callEvent.tenantId,
                startTime: callEvent.timestamp,
                answerTime: null,
                bridgeUuid: null,
              }
              setActiveCalls((prev) => [...prev, newCall])
              onCallCreate?.(newCall)
              break

            case "CHANNEL_ANSWER":
              setActiveCalls((prev) =>
                prev.map((call) =>
                  call.uuid === callEvent.uuid
                    ? { ...call, state: "ANSWERED", answerTime: callEvent.timestamp }
                    : call
                )
              )
              break

            case "CHANNEL_BRIDGE":
              setActiveCalls((prev) =>
                prev.map((call) =>
                  call.uuid === callEvent.uuid
                    ? { ...call, state: "BRIDGED", bridgeUuid: callEvent.bridgeUuid }
                    : call
                )
              )
              break

            case "CHANNEL_HANGUP":
            case "CHANNEL_HANGUP_COMPLETE":
              setActiveCalls((prev) =>
                prev.filter((call) => call.uuid !== callEvent.uuid)
              )
              onCallHangup?.(callEvent.uuid)
              break

            case "CHANNEL_EXECUTE":
            case "CHANNEL_EXECUTE_COMPLETE":
              if (callEvent.currentNodeId) {
                setActiveCalls((prev) =>
                  prev.map((call) =>
                    call.uuid === callEvent.uuid
                      ? { ...call, currentNodeId: callEvent.currentNodeId }
                      : call
                  )
                )
              }
              break

            case "CHANNEL_STATE":
              if (callEvent.state) {
                setActiveCalls((prev) =>
                  prev.map((call) =>
                    call.uuid === callEvent.uuid
                      ? { ...call, state: callEvent.state! }
                      : call
                  )
                )
              }
              break
          }
        }
      } catch (err) {
        console.error("Error parsing call event:", err)
      }
    }

    eventSource.onerror = () => {
      setIsConnected(false)
      eventSource.close()

      // Exponential backoff for reconnection
      const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000)
      reconnectAttempts.current++

      console.log(`Call events stream disconnected, reconnecting in ${delay}ms...`)
      setError(new Error("Connection lost"))

      reconnectTimeoutRef.current = setTimeout(() => {
        connect()
      }, delay)
    }
  }, [enabled, flowId, onEvent, onCallCreate, onCallHangup])

  const reconnect = useCallback(() => {
    reconnectAttempts.current = 0
    connect()
  }, [connect])

  useEffect(() => {
    connect()

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [connect])

  return {
    activeCalls,
    isConnected,
    error,
    reconnect,
  }
}

