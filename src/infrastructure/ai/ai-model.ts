/** A picture is base64, without the `data:` in front. */
export type AiPart =
  | { type: "text"; text: string }
  | { type: "image"; mime: string; base64: string }

export type AiReasoning = "off" | "low" | "medium" | "high" | "xhigh" | "max"

export type AiRequest = {
  /** What it must do, and never do. */
  system: string
  content: AiPart[]
  /** For the answer. Thinking first is given some more. */
  maxTokens: number
  /** How long someone will wait. 45 seconds unless said otherwise. */
  timeoutMs?: number
}

/**
 * All a feature knows of AI. Which provider and model answers is decided in
 * `index.ts`, so a feature never names one.
 */
export interface AiModel {
  complete(request: AiRequest): Promise<string>
}

export class AiError extends Error {
  /** What the provider answered. Undefined when it did not. */
  readonly status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = "AiError"
    this.status = status
  }
}
