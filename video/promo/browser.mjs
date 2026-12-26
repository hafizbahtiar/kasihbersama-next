// A headless browser for making the videos, driven as render.mjs does.
import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"

const browserPath =
  process.env.CHROME ??
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"

/** Runs `work` with a function that opens tabs, and closes everything after. */
export async function withBrowser(work) {
  const profile = await mkdtemp(join(tmpdir(), "kb-promo-"))
  const browser = spawn(
    browserPath,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      "--no-first-run",
      "--hide-scrollbars",
      "--allow-file-access-from-files",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] }
  )
  try {
    const port = await new Promise((resolve, reject) => {
      let log = ""
      browser.on("error", reject)
      browser.on("exit", () => reject(new Error(`Browser closed: ${log}`)))
      browser.stderr.on("data", (chunk) => {
        log += chunk
        const found = log.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/)
        if (found) resolve(found[1])
      })
    })
    return await work(() => openTab(port))
  } finally {
    if (browser.exitCode === null) {
      browser.kill()
      await once(browser, "exit")
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 5 })
  }
}

async function openTab(port) {
  const answer = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
    method: "PUT",
  })
  const socket = new WebSocket((await answer.json()).webSocketDebuggerUrl)
  await once(socket, "open")
  const waiting = new Map()
  let lastId = 0
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data)
    const call = waiting.get(id)
    waiting.delete(id)
    if (error) call?.reject(new Error(error.message))
    else call?.resolve(result)
  }
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++lastId, { resolve, reject })
      socket.send(JSON.stringify({ id: lastId, method, params }))
    })
  /** The value of an expression in the page. */
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (exceptionDetails)
      throw new Error(
        exceptionDetails.exception?.description ?? exceptionDetails.text
      )
    return result.value
  }
  /** Waits until an expression in the page is true, and answers with it. */
  const until = async (expression, seconds = 15) => {
    for (let tries = 0; tries < seconds * 10; tries++) {
      const value = await evaluate(expression).catch(() => undefined)
      if (value) return value
      await sleep(100)
    }
    throw new Error(`Never came true: ${expression}`)
  }
  return { send, evaluate, until, sleep }
}
