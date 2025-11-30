// Flow-to-Dialplan Converter
// Converts React Flow nodes and edges into FreeSWITCH dialplan actions

import { Node, Edge } from "reactflow"

// Dialplan action interface used by the dialplan route
export interface DialplanAction {
  app: string
  data?: string
}

// Synchronous version - converts nodes/edges directly to dialplan actions
// Used by the dialplan route when the flow data is already loaded
export function flowToDialplan(
  nodes: Node[],
  edges: Edge[],
  flowId: string,
  domain: string
): DialplanAction[] {
  const actions: DialplanAction[] = []
  
  if (!nodes || nodes.length === 0) {
    return actions
  }

  // Find the entry node (inbound-number node or first node with no incoming edges)
  const targetIds = new Set(edges.map((e) => e.target))
  
  let entryNodeId = nodes.find((n) => n.type === "inbound-number")?.id
  if (!entryNodeId) {
    // Find node with no incoming edges
    entryNodeId = nodes.find((n) => !targetIds.has(n.id))?.id
  }

  if (!entryNodeId) {
    return actions
  }

  // Build adjacency map
  const adjacencyMap = new Map<string, { targetId: string; sourceHandle?: string }[]>()
  for (const edge of edges) {
    if (!adjacencyMap.has(edge.source)) {
      adjacencyMap.set(edge.source, [])
    }
    adjacencyMap.get(edge.source)!.push({
      targetId: edge.target,
      sourceHandle: edge.sourceHandle || undefined,
    })
  }

  // Set flow tracking variables
  actions.push({ app: "set", data: `flow_id=${flowId}` })
  actions.push({ app: "set", data: `flow_domain=${domain}` })

  // Traverse the flow starting from entry node
  const visited = new Set<string>()
  traverseNodeSync(entryNodeId, nodes, adjacencyMap, actions, visited, domain)

  return actions
}

// Synchronous node traversal
function traverseNodeSync(
  nodeId: string,
  nodes: Node[],
  adjacencyMap: Map<string, { targetId: string; sourceHandle?: string }[]>,
  actions: DialplanAction[],
  visited: Set<string>,
  domain: string
): void {
  if (visited.has(nodeId)) return
  visited.add(nodeId)

  const node = nodes.find((n) => n.id === nodeId)
  if (!node) return

  // Set current node variable for ESL tracking
  actions.push({ app: "set", data: `current_node_id=${nodeId}` })
  actions.push({ app: "set", data: `current_node_type=${node.type}` })

  // Generate actions based on node type
  switch (node.type) {
    case "inbound-number":
      // Entry point - no action needed, just continue
      break

    case "extension":
      if (node.data?.extensionNumber) {
        const timeout = node.data.timeout || 30
        actions.push({ app: "set", data: `call_timeout=${timeout}` })
        actions.push({ app: "set", data: "hangup_after_bridge=true" })
        actions.push({ app: "bridge", data: `user/${node.data.extensionNumber}@${domain}` })
      }
      break

    case "call-group":
      if (node.data?.callGroupExtension) {
        // Transfer to call group extension
        actions.push({ app: "transfer", data: `${node.data.callGroupExtension} XML ${domain}` })
      }
      break

    case "ivr-menu":
      if (node.data?.ivrMenuExtension) {
        // Transfer to IVR menu extension
        actions.push({ app: "transfer", data: `${node.data.ivrMenuExtension} XML ${domain}` })
      }
      break

    case "time-condition":
      // Time conditions need special handling with proper branching
      // For now, set the variable and continue
      if (node.data?.timeConditionId) {
        actions.push({ app: "set", data: `time_condition_id=${node.data.timeConditionId}` })
      }
      
      // Follow match path by default (in production, would check actual time)
      const matchOutput = adjacencyMap.get(nodeId)?.find((e) => e.sourceHandle === "match")
      if (matchOutput) {
        traverseNodeSync(matchOutput.targetId, nodes, adjacencyMap, actions, visited, domain)
      }
      return

    case "voicemail":
      if (node.data?.extensionNumber) {
        actions.push({ app: "answer" })
        actions.push({ app: "sleep", data: "1000" })
        actions.push({ app: "voicemail", data: `default ${domain} ${node.data.extensionNumber}` })
      }
      break

    case "external-number":
      if (node.data?.number) {
        actions.push({ app: "set", data: "hangup_after_bridge=true" })
        actions.push({ app: "bridge", data: `sofia/gateway/default/${node.data.number}` })
      }
      break

    case "play-audio":
      if (node.data?.audioType === "tts" && node.data?.text) {
        actions.push({ app: "speak", data: `flite|kal|${node.data.text}` })
      } else if (node.data?.audioType === "file" && node.data?.filePath) {
        actions.push({ app: "playback", data: node.data.filePath })
      }
      break

    case "recording":
      if (node.data?.action === "start") {
        actions.push({ app: "set", data: "RECORD_STEREO=true" })
        actions.push({ app: "set", data: "recording_follow_transfer=true" })
        actions.push({ app: "record_session", data: "/var/lib/freeswitch/recordings/${uuid}.wav" })
      } else if (node.data?.action === "stop") {
        actions.push({ app: "stop_record_session", data: "/var/lib/freeswitch/recordings/${uuid}.wav" })
      }
      break

    case "set-variable":
      if (node.data?.variableName && node.data?.variableValue !== undefined) {
        actions.push({ app: "set", data: `${node.data.variableName}=${node.data.variableValue}` })
      }
      break

    case "webhook":
      if (node.data?.url) {
        const method = node.data.method || "POST"
        actions.push({ app: "curl", data: `${node.data.url} ${method}` })
        if (node.data.variableName) {
          actions.push({ app: "set", data: `${node.data.variableName}=\${curl_response_data}` })
        }
      }
      break

    case "wait":
      if (node.data?.duration) {
        actions.push({ app: "sleep", data: `${node.data.duration * 1000}` })
      }
      break

    case "conditional":
      // Handle conditional branching
      const trueOutput = adjacencyMap.get(nodeId)?.find((e) => e.sourceHandle === "true")
      const falseOutput = adjacencyMap.get(nodeId)?.find((e) => e.sourceHandle === "false")

      // For simple conditionals, we can use FreeSWITCH conditions
      if (node.data?.conditionType === "variable" && node.data?.variableName) {
        // Set up condition check - in production would use proper XML conditions
        actions.push({ app: "set", data: `condition_var=${node.data.variableName}` })
        actions.push({ app: "set", data: `condition_operator=${node.data.operator}` })
        actions.push({ app: "set", data: `condition_value=${node.data.value}` })
      }

      // Default to true branch
      if (trueOutput) {
        traverseNodeSync(trueOutput.targetId, nodes, adjacencyMap, actions, visited, domain)
      }
      return

    case "hangup":
      if (node.data?.playMessage && node.data?.message) {
        actions.push({ app: "speak", data: `flite|kal|${node.data.message}` })
      }
      actions.push({ app: "hangup" })
      return // Terminal node
  }

  // Continue to next node(s)
  const outputs = adjacencyMap.get(nodeId) || []
  for (const output of outputs) {
    traverseNodeSync(output.targetId, nodes, adjacencyMap, actions, visited, domain)
  }
}

// Convert DialplanAction array to XML string (for compatibility)
export function actionsToXml(actions: DialplanAction[]): string {
  return actions
    .map((action) => {
      if (action.data) {
        return `<action application="${escapeXml(action.app)}" data="${escapeXml(action.data)}"/>`
      }
      return `<action application="${escapeXml(action.app)}"/>`
    })
    .join("\n        ")
}

// Helper to escape XML special characters
function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

// Generate complete dialplan XML for a call flow
export function generateFlowDialplanXML(
  nodes: Node[],
  edges: Edge[],
  flowId: string,
  domain: string
): string {
  const actions = flowToDialplan(nodes, edges, flowId, domain)
  
  if (actions.length === 0) {
    return ""
  }

  return `
    <extension name="call_flow_${flowId}">
      <condition field="destination_number" expression=".*">
        ${actionsToXml(actions)}
      </condition>
    </extension>
  `
}
