import type { ThisDevice } from "../types/passkey"

/** Chromium only, and not in TypeScript's own types. */
type UserAgentData = {
  getHighEntropyValues(hints: string[]): Promise<{ model?: string }>
}

const BROWSERS = [
  // Chrome's name is in most of the others too, and Safari's in Chrome.
  [/Edg/, "Edge"],
  [/OPR/, "Opera"],
  [/SamsungBrowser/, "Samsung Internet"],
  [/Firefox|FxiOS/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"],
  [/Safari/, "Safari"],
] as const

/** As exact as the browser tells: a model only on Android. */
export async function describeThisDevice(): Promise<ThisDevice> {
  const { userAgent, maxTouchPoints } = navigator
  const browser =
    BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1] ?? "Pelayar"
  const system =
    ["iPhone", "iPad", "Android", "Windows", "CrOS", "Mac", "Linux"].find(
      (name) => userAgent.includes(name)
    ) ?? "peranti ini"
  if (system === "Android") {
    const { userAgentData } = navigator as { userAgentData?: UserAgentData }
    const hints = await userAgentData
      ?.getHighEntropyValues(["model"])
      .catch(() => undefined)
    return { browser, device: hints?.model || system }
  }
  // An iPad says it is a Mac, which has no touch screen.
  if (system === "Mac" && maxTouchPoints > 1) {
    return { browser, device: "iPad" }
  }
  return { browser, device: system === "CrOS" ? "Chromebook" : system }
}
