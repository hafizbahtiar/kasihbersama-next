// Renders intro-outro.html: `node video/render.mjs`. The MP4s land beside this
// file; the transparent MOVs, too heavy for git, in out/video.
// Needs ffmpeg and a Chromium browser (Brave, or the one named in CHROME).
import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { setTimeout } from "node:timers/promises"
import { fileURLToPath } from "node:url"

const FPS = 60
const browserPath =
  process.env.CHROME ??
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
const page = new URL("intro-outro.html", import.meta.url)
const mp4Dir = fileURLToPath(new URL(".", import.meta.url))
const movDir = fileURLToPath(new URL("../out/video/", import.meta.url))

/** Opens one tab and returns a function that sends it DevTools commands. */
async function openTab(port, url) {
  const answer = await fetch(
    `http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`,
    { method: "PUT" }
  )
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
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++lastId, { resolve, reject })
      socket.send(JSON.stringify({ id: lastId, method, params }))
    })
}

async function render(port, clip, size) {
  const send = await openTab(
    port,
    `${page.href}?clip=${clip}&size=${size}&render`
  )
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (exceptionDetails)
      throw new Error(exceptionDetails.exception?.description)
    return result.value
  }
  // A new tab shows a blank page first.
  for (let tries = 0; !(await evaluate("Boolean(window.clip)")); tries++) {
    if (tries === 100) throw new Error(`${page.href} did not open`)
    await setTimeout(50)
  }
  const { seconds, width, height } = await evaluate(`(async () => {
    await window.clip.ready
    const { seconds, width, height } = window.clip
    return { seconds, width, height }
  })()`)
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await send("Emulation.setDefaultBackgroundColorOverride", {
    color: { r: 0, g: 0, b: 0, a: 0 },
  })

  const frames = Math.round(seconds * FPS)
  const name = `${clip}-${size}`
  const bt709 =
    "-color_primaries bt709 -color_trc bt709 -colorspace bt709".split(" ")
  // The MP4 sits on white; the MOV keeps its transparency for editing.
  const ffmpeg = spawn(
    "ffmpeg",
    [
      ...`-y -v error -f image2pipe -framerate ${FPS} -c:v png -i -`.split(" "),
      "-filter_complex",
      `[0]split[a][b];color=white:s=${width}x${height}:r=${FPS}[w];` +
        `[w][a]overlay=shortest=1:format=gbrp,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[flat];` +
        `[b]scale=out_color_matrix=bt709:out_range=tv,format=yuva444p10le[clear]`,
      ...`-map [flat] -frames:v ${frames} -c:v libx264 -crf 14 -preset slow`.split(
        " "
      ),
      ...bt709,
      ...["-movflags", "+faststart", join(mp4Dir, `${name}.mp4`)],
      ..."-map [clear] -c:v prores_ks -profile:v 4444 -vendor apl0".split(" "),
      ...bt709,
      join(movDir, `${name}-transparent.mov`),
    ],
    { stdio: ["pipe", "inherit", "inherit"] }
  )
  const finished = once(ffmpeg, "close")

  for (let frame = 0; frame < frames; frame++) {
    await evaluate(`window.clip.draw(${frame / FPS})`)
    const { data } = await send("Page.captureScreenshot", {
      format: "png",
      optimizeForSpeed: true,
    })
    if (!ffmpeg.stdin.write(Buffer.from(data, "base64")))
      await Promise.race([once(ffmpeg.stdin, "drain"), finished])
  }
  ffmpeg.stdin.end()
  const [code] = await finished
  if (code !== 0) throw new Error(`ffmpeg failed on ${name}`)
  console.log(`${clip}-${size}: ${frames} frames`)
}

await mkdir(movDir, { recursive: true })
const profile = await mkdtemp(join(tmpdir(), "kb-video-"))
const browser = spawn(
  browserPath,
  [
    "--headless=new",
    "--remote-debugging-port=0",
    "--no-first-run",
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
  await Promise.all(
    ["intro", "outro"].flatMap((clip) =>
      ["wide", "tall"].map((size) => render(port, clip, size))
    )
  )
} finally {
  if (browser.exitCode === null) {
    browser.kill()
    await once(browser, "exit")
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 5 })
}
