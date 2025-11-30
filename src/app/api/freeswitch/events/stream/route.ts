import { NextRequest } from "next/server"
import { auth } from "@/auth"
import { 
  eslEventEmitter, 
  getActiveCallsForFlow, 
  getActiveCallsForTenant,
  type CallEvent,
  type ActiveCall 
} from "@/lib/esl-service"

export const dynamic = "force-dynamic"

// SSE endpoint for streaming call events to clients
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session || !session.user) {
    return new Response("Unauthorized", { status: 401 })
  }

  const tenantId = session.user.tenantId
  const { searchParams } = new URL(req.url)
  const flowId = searchParams.get("flowId")

  // Create a readable stream for SSE
  const stream = new ReadableStream({
    start(controller) {
      // Send initial active calls
      const sendInitialCalls = () => {
        let activeCalls: ActiveCall[]
        if (flowId) {
          activeCalls = getActiveCallsForFlow(flowId)
        } else if (tenantId) {
          activeCalls = getActiveCallsForTenant(tenantId)
        } else {
          activeCalls = []
        }

        const initEvent = {
          type: "init",
          activeCalls,
        }
        controller.enqueue(`data: ${JSON.stringify(initEvent)}\n\n`)
      }

      sendInitialCalls()

      // Event handler
      const handleEvent = (event: CallEvent) => {
        try {
          const sseEvent = {
            type: "call-event",
            event,
          }
          controller.enqueue(`data: ${JSON.stringify(sseEvent)}\n\n`)
        } catch (error) {
          console.error("Error sending SSE event:", error)
        }
      }

      // Subscribe to events
      if (flowId) {
        eslEventEmitter.on(`flow-event:${flowId}`, handleEvent)
      } else if (tenantId) {
        eslEventEmitter.on(`call-event:${tenantId}`, handleEvent)
      }

      // Heartbeat to keep connection alive
      const heartbeatInterval = setInterval(() => {
        try {
          controller.enqueue(`: heartbeat\n\n`)
        } catch {
          clearInterval(heartbeatInterval)
        }
      }, 30000)

      // Cleanup on close
      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeatInterval)
        if (flowId) {
          eslEventEmitter.off(`flow-event:${flowId}`, handleEvent)
        } else if (tenantId) {
          eslEventEmitter.off(`call-event:${tenantId}`, handleEvent)
        }
        controller.close()
      })
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  })
}

