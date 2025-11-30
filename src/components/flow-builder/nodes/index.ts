import InboundNumberNode from "./InboundNumberNode"
import ExtensionNode from "./ExtensionNode"
import CallGroupNode from "./CallGroupNode"
import IvrMenuNode from "./IvrMenuNode"
import TimeConditionNode from "./TimeConditionNode"
import VoicemailNode from "./VoicemailNode"
import ExternalNumberNode from "./ExternalNumberNode"
import PlayAudioNode from "./PlayAudioNode"
import WebhookNode from "./WebhookNode"
import ConditionalNode from "./ConditionalNode"
import WaitNode from "./WaitNode"
import HangupNode from "./HangupNode"
import RecordingNode from "./RecordingNode"
import SetVariableNode from "./SetVariableNode"

// Node type registry for React Flow
export const nodeTypes = {
  "inbound-number": InboundNumberNode,
  extension: ExtensionNode,
  "call-group": CallGroupNode,
  "ivr-menu": IvrMenuNode,
  "time-condition": TimeConditionNode,
  voicemail: VoicemailNode,
  "external-number": ExternalNumberNode,
  "play-audio": PlayAudioNode,
  webhook: WebhookNode,
  conditional: ConditionalNode,
  wait: WaitNode,
  hangup: HangupNode,
  recording: RecordingNode,
  "set-variable": SetVariableNode,
}

// Node categories for the palette
export const nodeCategories = [
  {
    name: "Triggers",
    color: "emerald",
    nodes: [
      {
        type: "inbound-number",
        label: "Inbound Number",
        icon: "Phone",
        description: "Entry point for inbound calls",
      },
    ],
  },
  {
    name: "Routing",
    color: "blue",
    nodes: [
      {
        type: "extension",
        label: "Extension",
        icon: "User",
        description: "Route to an extension",
      },
      {
        type: "call-group",
        label: "Call Group",
        icon: "Users",
        description: "Route to a call group",
      },
      {
        type: "ivr-menu",
        label: "IVR Menu",
        icon: "Menu",
        description: "Route to an IVR menu",
      },
      {
        type: "time-condition",
        label: "Time Condition",
        icon: "Clock",
        description: "Branch based on time",
      },
      {
        type: "voicemail",
        label: "Voicemail",
        icon: "Voicemail",
        description: "Send to voicemail",
      },
      {
        type: "external-number",
        label: "External Number",
        icon: "PhoneOutgoing",
        description: "Forward to external number",
      },
    ],
  },
  {
    name: "Actions",
    color: "purple",
    nodes: [
      {
        type: "play-audio",
        label: "Play Audio",
        icon: "Volume2",
        description: "Play announcement",
      },
      {
        type: "recording",
        label: "Recording",
        icon: "Disc",
        description: "Start/stop recording",
      },
      {
        type: "set-variable",
        label: "Set Variable",
        icon: "Variable",
        description: "Set a channel variable",
      },
      {
        type: "webhook",
        label: "Webhook",
        icon: "Globe",
        description: "HTTP request",
      },
      {
        type: "wait",
        label: "Wait",
        icon: "Timer",
        description: "Pause for duration",
      },
      {
        type: "conditional",
        label: "Conditional",
        icon: "GitBranch",
        description: "If/else branch",
      },
      {
        type: "hangup",
        label: "Hangup",
        icon: "PhoneOff",
        description: "End the call",
      },
    ],
  },
]

// Node data interfaces
export interface BaseNodeData {
  label?: string
  isLive?: boolean
  isActive?: boolean
}

export interface InboundNumberNodeData extends BaseNodeData {
  phoneNumberId?: string
  phoneNumber?: string
  name?: string
}

export interface ExtensionNodeData extends BaseNodeData {
  extensionId?: string
  extensionNumber?: string
  timeout?: number
  createNew?: boolean
}

export interface CallGroupNodeData extends BaseNodeData {
  callGroupId?: string
  callGroupName?: string
  createNew?: boolean
}

export interface IvrMenuNodeData extends BaseNodeData {
  ivrMenuId?: string
  ivrMenuName?: string
  createNew?: boolean
}

export interface TimeConditionNodeData extends BaseNodeData {
  timeConditionId?: string
  timeConditionName?: string
  createNew?: boolean
}

export interface VoicemailNodeData extends BaseNodeData {
  extensionNumber?: string
}

export interface ExternalNumberNodeData extends BaseNodeData {
  number?: string
}

export interface PlayAudioNodeData extends BaseNodeData {
  audioType?: "tts" | "file"
  text?: string
  voiceId?: string
  filePath?: string
}

export interface WebhookNodeData extends BaseNodeData {
  url?: string
  method?: "GET" | "POST" | "PUT" | "DELETE"
  headers?: Record<string, string>
  body?: string
  variableName?: string
  continueOnFailure?: boolean
}

export interface ConditionalNodeData extends BaseNodeData {
  conditionType?: "caller_id" | "variable" | "time"
  operator?: "equals" | "contains" | "starts_with" | "regex"
  value?: string
  variableName?: string
}

export interface WaitNodeData extends BaseNodeData {
  duration?: number // seconds
}

export interface HangupNodeData extends BaseNodeData {
  playMessage?: boolean
  message?: string
}

export interface RecordingNodeData extends BaseNodeData {
  action?: "start" | "stop"
}

export interface SetVariableNodeData extends BaseNodeData {
  variableName?: string
  variableValue?: string
}

export type FlowNodeData =
  | InboundNumberNodeData
  | ExtensionNodeData
  | CallGroupNodeData
  | IvrMenuNodeData
  | TimeConditionNodeData
  | VoicemailNodeData
  | ExternalNumberNodeData
  | PlayAudioNodeData
  | WebhookNodeData
  | ConditionalNodeData
  | WaitNodeData
  | HangupNodeData
  | RecordingNodeData
  | SetVariableNodeData
