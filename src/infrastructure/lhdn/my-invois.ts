type Config = {
  /** `https://api.myinvois.hasil.gov.my`, or that of LHDN's sandbox. */
  baseUrl: string
  clientId: string
  clientSecret: string
  fetcher?: typeof fetch
}

const TIMEOUT_MS = 10_000

/** LHDN's own system: https://sdk.myinvois.hasil.gov.my/einvoicingapi/ */
export class MyInvois {
  private readonly config: Config
  /** Good for an hour, and LHDN blocks whoever asks for one every time. */
  private token?: { value: string; until: number }

  constructor(config: Config) {
    this.config = config
  }

  /** Whether this TIN belongs to this identity number. It says nothing of the name. */
  async matches(tin: string, idType: string, idNumber: string) {
    const path = `/api/v1.0/taxpayer/validate/${encodeURIComponent(tin)}?${new URLSearchParams({ idType, idValue: idNumber })}`
    let response = await this.get(path)
    if (response.status === 401) {
      // Ended early.
      this.token = undefined
      response = await this.get(path)
    }
    if (response.ok) {
      return true
    }
    // 404: no such pair. 400: not even written like one.
    if (response.status === 404 || response.status === 400) {
      return false
    }
    throw new Error(`MyInvois answered ${response.status}`)
  }

  private async get(path: string) {
    return this.send(path, {
      headers: { Authorization: `Bearer ${await this.logIn()}` },
    })
  }

  private async logIn() {
    if (this.token && this.token.until > Date.now()) {
      return this.token.value
    }
    const response = await this.send("/connect/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        grant_type: "client_credentials",
        scope: "InvoicingAPI",
      }),
    })
    const answer = (await response.json().catch(() => null)) as {
      access_token?: unknown
      expires_in?: unknown
    } | null
    if (!response.ok || typeof answer?.access_token !== "string") {
      throw new Error(`MyInvois refused the login: ${response.status}`)
    }
    this.token = {
      value: answer.access_token,
      // A minute early, or it could end on the way.
      until: Date.now() + (Number(answer.expires_in) || 0) * 1000 - 60_000,
    }
    return this.token.value
  }

  private send(path: string, init: RequestInit) {
    return (this.config.fetcher ?? fetch)(this.config.baseUrl + path, {
      ...init,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((cause: Error) => {
      // Not the address, which holds an identity number.
      throw new Error(`MyInvois cannot be reached: ${cause.name}`)
    })
  }
}
