// Builds the five marketing videos, each for a laptop and a phone:
// `node video/promo/promo.mjs [one id]`. They land in out/promo. Needs ffmpeg, the
// pictures from capture.mjs and the outro from `node video/render.mjs`.
import { execFileSync, spawn } from "node:child_process"
import { once } from "node:events"
import { mkdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

import { withBrowser } from "./browser.mjs"
import { compose } from "./music.mjs"
import { VIDEOS, VIEWS } from "./script.mjs"

const FPS = 30
const AT_ONCE = 4
const OUTRO = 6.6
const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const out = here("../../out/promo/")
const work = join(out, "work")
const shotsDir = join(out, "shots")
mkdirSync(work, { recursive: true })
const only = process.argv[2]
const videos = VIDEOS.filter(({ id }) => !only || id === only)

/** When everything happens: the same in both sizes. */
function planOf(video) {
  let now = 0
  const [first, ...scenes] = video.scenes.map((scene) => {
    const from = now
    now += scene.seconds
    return { ...scene, from, to: now }
  })
  return {
    hook: {
      lines: first.lines,
      to: first.to,
      at: first.lines.map((_, i) =>
        // The first is there at once: a list shows the first frame.
        i ? 0.1 + (i * (first.to - 0.6)) / first.lines.length : -1
      ),
    },
    scenes,
    outro: now,
    seconds: now + OUTRO,
  }
}

function pictures(plan, size) {
  const { width, height, marks } = JSON.parse(
    readFileSync(join(shotsDir, `${size}.json`), "utf8")
  )
  const shots = []
  const presses = []
  for (const { shots: names, from, to } of plan.scenes) {
    const each = (to - from) / names.length
    for (const [i, name] of names.entries()) {
      const times = (marks[name]?.frames ?? [0]).map((ms) => ms / 1000)
      shots.push({
        name,
        from: from + i * each,
        view: VIEWS[size][name] ?? [0.5, 0.5, 1],
        times,
        files:
          times.length > 1
            ? times.map(
                (_, n) =>
                  `../../out/promo/shots/${size}-${name}-${String(n).padStart(2, "0")}.jpg`
              )
            : [`../../out/promo/shots/${size}-${name}.jpg`],
      })
      if (i < names.length - 1) {
        const { x, y, w, h } = marks[name]
        presses.push({
          at: from + (i + 1) * each - 0.05,
          x: (x + w / 2) / width,
          y: (y + h / 2) / height,
        })
      }
    }
  }
  return { shots, presses }
}

async function film(open, video, plan, size) {
  const tab = await open()
  await tab.send("Page.navigate", {
    url: new URL("promo.html", import.meta.url).href,
  })
  await tab.until("Boolean(window.prepare)")
  const { width, height } = await tab.evaluate(
    `prepare(${JSON.stringify({ ...plan, ...pictures(plan, size), size })})`
  )
  await tab.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  })
  const file = join(work, `${video.id}-${size}.mp4`)
  const frames = Math.round((plan.outro + 1.2) * FPS)
  const colours =
    "-color_primaries bt709 -color_trc bt709 -colorspace bt709".split(" ")
  // The outro closes over the last picture, then holds the whole screen.
  const ffmpeg = spawn(
    "ffmpeg",
    [
      ..."-y -v error -f image2pipe -c:v mjpeg".split(" "),
      ...["-framerate", String(FPS), "-i", "-"],
      ...["-i", here(`../../out/video/outro-${size}-transparent.mov`)],
      "-filter_complex",
      `[0]tpad=stop_mode=clone:stop_duration=${OUTRO},scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p[a];` +
        `[1]fps=${FPS},setpts=PTS+${plan.outro}/TB[b];` +
        `[a][b]overlay=eof_action=pass,format=yuv420p[v]`,
      ...["-map", "[v]", "-t", plan.seconds.toFixed(3)],
      ..."-c:v libx264 -crf 17 -preset medium -threads 3".split(" "),
      ...colours,
      file,
    ],
    { stdio: ["pipe", "inherit", "inherit"] }
  )
  const finished = once(ffmpeg, "close")
  for (let frame = 0; frame < frames; frame++) {
    await tab.evaluate(`draw(${frame / FPS})`)
    const { data } = await tab.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 96,
      optimizeForSpeed: true,
    })
    if (!ffmpeg.stdin.write(Buffer.from(data, "base64")))
      await Promise.race([once(ffmpeg.stdin, "drain"), finished])
  }
  ffmpeg.stdin.end()
  const [code] = await finished
  if (code !== 0) throw new Error(`ffmpeg failed on ${file}`)
  // Not waited for: the tab can be gone before it answers.
  void tab.send("Page.close")
}

function musicFor(video, plan) {
  const raw = join(work, `${video.id}.wav`)
  const file = join(work, `${video.id}.m4a`)
  const { presses } = pictures(plan, "wide")
  compose(
    video.music,
    plan.seconds,
    presses.map(({ at }) => at),
    raw
  )
  execFileSync("ffmpeg", [
    ...["-y", "-v", "error", "-i", raw],
    ...["-af", "loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000"],
    ..."-c:a aac -b:a 192k".split(" "),
    file,
  ])
  return file
}

const jobs = videos.flatMap((video) => {
  const plan = planOf(video)
  console.log(`${video.id}: ${plan.seconds.toFixed(1)} s`)
  const music = musicFor(video, plan)
  return ["wide", "tall"].map((size) => ({ video, plan, size, music }))
})
await withBrowser((open) =>
  Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let job; (job = jobs.shift());) {
        const { video, plan, size, music } = job
        await film(open, video, plan, size)
        const name = `${video.id}-${size === "wide" ? "laptop" : "telefon"}.mp4`
        execFileSync("ffmpeg", [
          ..."-y -v error -i".split(" "),
          join(work, `${video.id}-${size}.mp4`),
          ...["-i", music, "-c", "copy", "-movflags", "+faststart"],
          join(out, name),
        ])
        console.log(name)
      }
    })
  )
)
