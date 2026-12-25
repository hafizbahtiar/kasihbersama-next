import {
  AiError,
  type AiModel,
  type AiReasoning,
  type AiRequest,
} from "./ai-model.ts"

type Config = {
  baseUrl: string
  apiKey: string
  model: string
  reasoning: AiReasoning
  /** A header that takes a new id for each conversation. */
  sessionHeader?: string
  headers?: Record<string, string>
  fetcher?: typeof fetch
}

/** Any provider that speaks OpenAI's `/chat/completions`. */
export class OpenAiCompatibleModel implements AiModel {
  private readonly config: Config

  constructor(config: Config) {
    this.config = config
  }

  async complete({
    system,
    content,
    maxTokens,
    timeoutMs = 45_000,
  }: AiRequest) {
    const { baseUrl, apiKey, model, reasoning, sessionHeader, headers } =
      this.config
    const isThinking = reasoning !== "off"
    const response = await (this.config.fetcher ?? fetch)(
      `${baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          ...headers,
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...(sessionHeader && { [sessionHeader]: crypto.randomUUID() }),
        },
        body: JSON.stringify({
          model,
          reasoning_effort: reasoning,
          // Thinking counts as tokens too, and some models refuse these with it.
          ...(!isThinking && { temperature: 0, max_tokens: maxTokens }),
          messages: [
            { role: "system", content: system },
            {
              role: "user",
              content: content.map((part) =>
                part.type === "text"
                  ? part
                  : {
                      type: "image_url",
                      image_url: {
                        url: `data:${part.mime};base64,${part.base64}`,
                      },
                    }
              ),
            },
          ],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      }
    ).catch((cause: Error) => {
      throw new AiError(`${model}: ${cause.name}`)
    })
    if (!response.ok) {
      // Not its body, which can repeat what was sent.
      throw new AiError(`${model} answered ${response.status}`, response.status)
    }
    const answer = (await response.json().catch(() => null)) as {
      choices?: { message?: { content?: unknown } }[]
    } | null
    const text = answer?.choices?.[0]?.message?.content
    if (typeof text !== "string" || !text) {
      throw new AiError(`${model} answered without text`)
    }
    return text
  }
}
