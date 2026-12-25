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
  /**
   * What makes this provider keep nothing and train on nothing, or refuse. A
   * provider without such a thing cannot be used, so it is never optional.
   */
  noStorageHeaders: Record<string, string>
  fetcher?: typeof fetch
}

/**
 * What thinking may cost at most, since it counts as tokens too. Without a limit
 * a model that does not stop is paid for until the timeout.
 */
const MAX_THINKING = 10_000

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
    const {
      baseUrl,
      apiKey,
      model,
      reasoning,
      sessionHeader,
      noStorageHeaders,
    } = this.config
    const isThinking = reasoning !== "off"
    const response = await (this.config.fetcher ?? fetch)(
      `${baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          ...noStorageHeaders,
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...(sessionHeader && { [sessionHeader]: crypto.randomUUID() }),
        },
        body: JSON.stringify({
          model,
          reasoning_effort: reasoning,
          max_tokens: maxTokens + (isThinking ? MAX_THINKING : 0),
          // Some models refuse this one while they think.
          ...(!isThinking && { temperature: 0 }),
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
