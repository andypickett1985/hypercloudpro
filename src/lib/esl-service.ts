/**
 * FreeSWITCH Event Socket Layer (ESL) Service
 * Connects to FreeSWITCH via ESL to receive real-time call events
 */

import { EventEmitter } from "events"

// ESL event types we care about
export type ESLEventType =
  | "CHANNEL_CREATE"
  | "CHANNEL_ANSWER"
  | "CHANNEL_BRIDGE"
  | "CHANNEL_HANGUP"
  | "CHANNEL_HANGUP_COMPLETE"
  | "DTMF"
  | "RECORD_START"
  | "RECORD_STOP"
  | "CHANNEL_EXECUTE"
  | "CHANNEL_EXECUTE_COMPLETE"
  | "CHANNEL_PROGRESS"
  | "CHANNEL_PROGRESS_MEDIA"
  | "CHANNEL_STATE"
  | "CUSTOM"

// Parsed call event
export interface CallEvent {
  type: ESLEventType
  uuid: string
  timestamp: Date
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
  rawData?: Record<string, string>
}

// Active call tracking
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
  startTime: Date
  answerTime: Date | null
  bridgeUuid: string | null
}

// In-memory store for active calls
const activeCalls = new Map<string, ActiveCall>()

// Event emitter for broadcasting events
class ESLEventEmitter extends EventEmitter {
  private static instance: ESLEventEmitter

  static getInstance(): ESLEventEmitter {
    if (!ESLEventEmitter.instance) {
      ESLEventEmitter.instance = new ESLEventEmitter()
    }
    return ESLEventEmitter.instance
  }
}

export const eslEventEmitter = ESLEventEmitter.getInstance()

// Get all active calls
export function getActiveCalls(): ActiveCall[] {
  return Array.from(activeCalls.values())
}

// Get active calls for a specific tenant/domain
export function getActiveCallsForTenant(tenantId: string): ActiveCall[] {
  return Array.from(activeCalls.values()).filter(
    (call) => call.tenantId === tenantId
  )
}

// Get active calls for a specific flow
export function getActiveCallsForFlow(flowId: string): ActiveCall[] {
  return Array.from(activeCalls.values()).filter(
    (call) => call.flowId === flowId
  )
}

// Parse ESL event headers into a CallEvent
export function parseESLEvent(headers: Record<string, string>): CallEvent | null {
  const eventName = headers["Event-Name"] as ESLEventType
  const uuid = headers["Unique-ID"] || headers["Channel-Call-UUID"]

  if (!uuid) {
    return null
  }

  const direction = parseDirection(headers)

  return {
    type: eventName,
    uuid,
    timestamp: new Date(),
    callerIdNumber: headers["Caller-Caller-ID-Number"] || headers["variable_caller_id_number"] || null,
    callerIdName: headers["Caller-Caller-ID-Name"] || headers["variable_caller_id_name"] || null,
    destinationNumber: headers["Caller-Destination-Number"] || null,
    direction,
    state: headers["Channel-State"] || null,
    flowId: headers["variable_flow_id"] || null,
    currentNodeId: headers["variable_current_node"] || null,
    domain: headers["variable_domain_name"] || null,
    tenantId: headers["variable_flow_tenant"] || null,
    hangupCause: headers["Hangup-Cause"] || null,
    bridgeUuid: headers["Other-Leg-Unique-ID"] || null,
    answered: headers["Answer-State"] === "answered",
    duration: parseInt(headers["variable_billsec"] || "0", 10),
    rawData: headers,
  }
}

function parseDirection(headers: Record<string, string>): "inbound" | "outbound" | "internal" {
  const direction = headers["Call-Direction"] || headers["variable_direction"]
  if (direction === "inbound") return "inbound"
  if (direction === "outbound") return "outbound"
  return "internal"
}

// Handle incoming ESL event
export function handleESLEvent(event: CallEvent): void {
  switch (event.type) {
    case "CHANNEL_CREATE":
      handleChannelCreate(event)
      break
    case "CHANNEL_ANSWER":
      handleChannelAnswer(event)
      break
    case "CHANNEL_BRIDGE":
      handleChannelBridge(event)
      break
    case "CHANNEL_HANGUP":
    case "CHANNEL_HANGUP_COMPLETE":
      handleChannelHangup(event)
      break
    case "CHANNEL_EXECUTE":
    case "CHANNEL_EXECUTE_COMPLETE":
      handleChannelExecute(event)
      break
    case "CHANNEL_STATE":
      handleChannelState(event)
      break
    default:
      // Emit generic event
      break
  }

  // Emit the event for subscribers
  eslEventEmitter.emit("call-event", event)
  
  // Emit tenant-specific event if we have tenant info
  if (event.tenantId) {
    eslEventEmitter.emit(`call-event:${event.tenantId}`, event)
  }
  
  // Emit flow-specific event if we have flow info
  if (event.flowId) {
    eslEventEmitter.emit(`flow-event:${event.flowId}`, event)
  }
}

function handleChannelCreate(event: CallEvent): void {
  const activeCall: ActiveCall = {
    uuid: event.uuid,
    callerIdNumber: event.callerIdNumber,
    callerIdName: event.callerIdName,
    destinationNumber: event.destinationNumber,
    direction: event.direction,
    state: "RINGING",
    flowId: event.flowId,
    currentNodeId: event.currentNodeId,
    domain: event.domain,
    tenantId: event.tenantId,
    startTime: event.timestamp,
    answerTime: null,
    bridgeUuid: null,
  }
  activeCalls.set(event.uuid, activeCall)
  eslEventEmitter.emit("call-create", activeCall)
}

function handleChannelAnswer(event: CallEvent): void {
  const call = activeCalls.get(event.uuid)
  if (call) {
    call.state = "ANSWERED"
    call.answerTime = event.timestamp
    eslEventEmitter.emit("call-answer", call)
  }
}

function handleChannelBridge(event: CallEvent): void {
  const call = activeCalls.get(event.uuid)
  if (call) {
    call.state = "BRIDGED"
    call.bridgeUuid = event.bridgeUuid
    eslEventEmitter.emit("call-bridge", call)
  }
}

function handleChannelHangup(event: CallEvent): void {
  const call = activeCalls.get(event.uuid)
  if (call) {
    call.state = "HANGUP"
    eslEventEmitter.emit("call-hangup", { ...call, hangupCause: event.hangupCause })
    activeCalls.delete(event.uuid)
  }
}

function handleChannelExecute(event: CallEvent): void {
  const call = activeCalls.get(event.uuid)
  if (call && event.currentNodeId) {
    call.currentNodeId = event.currentNodeId
    eslEventEmitter.emit("call-node-change", call)
  }
}

function handleChannelState(event: CallEvent): void {
  const call = activeCalls.get(event.uuid)
  if (call && event.state) {
    call.state = event.state
  }
}

// Simulate ESL connection for development (since we can't use real ESL in Next.js runtime)
// In production, this would connect to FreeSWITCH via ESL or receive events via webhook
export function initESLConnection(): void {
  console.log("ESL Service initialized (webhook mode)")
  
  // Clean up stale calls periodically (calls that might have been missed)
  setInterval(() => {
    const now = Date.now()
    const staleThreshold = 60 * 60 * 1000 // 1 hour
    
    for (const [uuid, call] of activeCalls.entries()) {
      if (now - call.startTime.getTime() > staleThreshold) {
        console.log(`Cleaning up stale call: ${uuid}`)
        activeCalls.delete(uuid)
      }
    }
  }, 60000) // Check every minute
}

// Process event from webhook (used by the ESL webhook endpoint)
export function processWebhookEvent(eventData: Record<string, string>): void {
  const event = parseESLEvent(eventData)
  if (event) {
    handleESLEvent(event)
  }
}

