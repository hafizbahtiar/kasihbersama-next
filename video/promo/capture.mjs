// Photographs the real app for the videos: `node video/promo/capture.mjs wide|tall`,
// and only the calendar with `calendar` after that.
// Needs a copy of the app on SITE holding family.mjs, never one with real data,
// with the session token in TOKEN. Pictures land in out/promo/shots.
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

import { withBrowser } from "./browser.mjs"

const { SITE = "http://localhost:8799", TOKEN } = process.env
const [, , size, part] = process.argv
const screen = {
  wide: { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false },
  tall: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true },
}[size]
const folder = fileURLToPath(new URL("../../out/promo/shots/", import.meta.url))
await mkdir(folder, { recursive: true })

const RECEIPT = `<!doctype html><style>
  body { margin: 0; background: #b9a58c; font: 500 25px/1.6 Menlo, monospace; color: #222 }
  main { width: 560px; margin: 50px auto; padding: 44px 40px; background: #fdfcf8; box-shadow: 0 16px 40px #0005; transform: rotate(-1.2deg) }
  h1 { font-size: 34px; margin: 0; text-align: center } p { margin: 0; text-align: center }
  div { display: flex; justify-content: space-between } hr { border: 0; border-top: 3px dashed #888; margin: 20px 0 } b { font-size: 34px }
</style><main><h1>KEDAI HARMONI</h1><p>Contoh resit</p><p>26/12/2026 10:42</p><hr>
<div><span>Beras 5kg</span><span>26.90</span></div><div><span>Telur 1 papan</span><span>13.50</span></div>
<div><span>Susu 2 x 7.20</span><span>14.40</span></div><div><span>Roti</span><span>4.20</span></div>
<div><span>Ayam</span><span>18.90</span></div><hr><div><b>JUMLAH</b><b>RM 77.90</b></div>
<div><span>Tunai</span><span>77.90</span></div><hr><p>Terima kasih</p></main>`

/** Whatever has this text or label, the smallest and foremost. */
const FIND = `window.find1 = (text) => {
  const named = [...document.querySelectorAll("a, button, label, [role=radio], [role=tab], [role=button], h1, h2, h3, th, td, p, span, div")]
    .filter((it) => (it.getAttribute("aria-label") ?? it.innerText ?? "").trim().startsWith(text))
    .map((it) => ({ it, box: it.getBoundingClientRect() }))
    .filter(({ it, box }) => box.width > 1 && box.height > 1 && it.checkVisibility())
  const inside = named.filter(({ it }) => it.closest("[role=dialog]"))
  return (inside.length ? inside : named).sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height)[0]?.it
}
window.boxOf = (text) => {
  const it = find1(text)
  if (!it) return
  const { x, y, width: w, height: h } = it.getBoundingClientRect()
  return { x, y, w, h }
}; true`

await withBrowser(async (open) => {
  const paper = await open()
  await paper.send("Emulation.setDeviceMetricsOverride", {
    width: 700,
    height: 860,
    deviceScaleFactor: 2,
    mobile: false,
  })
  const { frameTree } = await paper.send("Page.getFrameTree")
  await paper.send("Page.setDocumentContent", {
    frameId: frameTree.frame.id,
    html: RECEIPT,
  })
  await paper.sleep(200)
  const photo = await paper.send("Page.captureScreenshot", {
    format: "jpeg",
    quality: 92,
  })
  const receipt = join(folder, "receipt.jpg")
  await writeFile(receipt, Buffer.from(photo.data, "base64"))

  const tab = await open()
  await tab.send("Emulation.setDeviceMetricsOverride", screen)
  await tab.send("Network.setCookie", {
    name: "kb_session",
    value: TOKEN,
    url: SITE,
  })
  const list = join(folder, `${size}.json`)
  const marks = part ? JSON.parse(await readFile(list, "utf8")).marks : {}
  const go = async (path, text) => {
    await tab.send("Page.navigate", { url: SITE + path })
    await tab.sleep(1500)
    await tab.evaluate(FIND)
    await tab.until(`Boolean(find1(${JSON.stringify(text)}))`)
  }
  /** `at` names what a finger presses next, to draw it there. */
  const shoot = async (name, at) => {
    await tab.sleep(700)
    const { data } = await tab.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 95,
    })
    await writeFile(
      join(folder, `${size}-${name}.jpg`),
      Buffer.from(data, "base64")
    )
    marks[name] = at
      ? await tab.until(`boxOf(${JSON.stringify(at)})`)
      : undefined
    console.log(size, name)
  }
  const press = async (text) => {
    const { x, y, w, h } = await tab.until(`boxOf(${JSON.stringify(text)})`)
    const point = {
      x: x + w / 2,
      y: y + h / 2,
      button: "left",
      clickCount: 1,
    }
    await tab.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point })
    await tab.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      ...point,
    })
    await tab.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      ...point,
    })
    // Away, so nothing looks hovered.
    await tab.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: 2,
      y: 2,
    })
  }

  if (!part) await takeRooms()
  await takeCalendar()
  if (!part) await takeVehiclesAndReceipt()

  async function takeRooms() {
    await go("/home", "Hai, Aiman")
    await shoot("home", "Peringatan")
    await press("Peringatan")
    await shoot("bell", "Bil elektrik")

    await go("/circles/rumah", "Keluarga Kami")
    await shoot("circle")
    await go("/circles/rumah/members", "Nama")
    await shoot("members")

    await go("/circles/rumah/tasks", "Saya buat")
    const mine = "Saya buat: Ambil kek"
    await shoot("free", mine)
    await press(mine)
    await tab.until(`!find1(${JSON.stringify(mine)})`)
    await shoot("taken")
    await tab.evaluate(`document.activeElement.blur()`)
    await go("/circles/rumah/tasks", "Bil elektrik")
    if (size === "wide") {
      await shoot("unpaid", "Sudah bayar")
      await press("Sudah bayar")
    } else {
      // The buttons are off the side on a phone: the row opens them.
      await shoot("unpaid", "Bil elektrik")
      await press("Bil elektrik")
      await tab.sleep(800)
      await press("Sudah bayar")
    }
    await tab.until(`Boolean(find1("Rekod bayaran"))`)
    await shoot("pay", "Rekod bayaran")
    await press("Rekod bayaran")
    await tab.until(`!find1("Rekod bayaran")`)
    await shoot("paid")
  }

  async function takeCalendar() {
    await go("/calendar", "Hari ini")
    const next = await tab.until(
      `document.querySelectorAll('[aria-label="Tukar tarikh"] :is(a, button)')[1]?.getAttribute("aria-label")`
    )
    await shoot("month", next)
    await press(next)
    await tab.until(`Boolean(find1("Januari 2027"))`)
    await shoot("january", "Minggu")
    await go("/calendar", "Hari ini")
    await press("Minggu")
    await tab.sleep(900)
    await press(
      await tab.until(
        `document.querySelectorAll('[aria-label="Tukar tarikh"] :is(a, button)')[1]?.getAttribute("aria-label")`
      )
    )
    await tab.sleep(900)
    // Where the week is busiest.
    await tab.evaluate(`[...document.querySelectorAll("button")]
    .find((it) => it.innerText.includes("Kenduri") && it.checkVisibility())
    .scrollIntoView({ block: "center", inline: "center" })`)
    await shoot("week", "Tambah acara")
    await tab.evaluate(
      `find1("Tambah acara").scrollIntoView({ block: "center" })`
    )
    await press("Tambah acara")
    await tab.until(`Boolean(find1("Siapa boleh melihatnya"))`)
    await tab.sleep(600)
    await tab.evaluate(
      `find1("Siapa boleh melihatnya").scrollIntoView({ block: "center" })`
    )
    await shoot("event", "Siapa boleh melihatnya")
  }

  async function takeVehiclesAndReceipt() {
    await go("/vehicles", "Kereta keluarga")
    await shoot("vehicles", "Kereta keluarga")
    await go("/vehicles/kereta?tab=services", "Bengkel")
    await shoot("services")
    await go("/vehicles/kereta?tab=sharing", "Keluarga Kami")
    await shoot("sharing", "Keluarga Kami")

    // Last: with its form filled in, the page asks before it lets go.
    await go("/circles/rumah/payments", "Tambah resit")
    await shoot("spent", "Tambah resit")
    await press("Tambah resit")
    await tab.until(`Boolean(document.querySelector("input[type=file]"))`)
    const { root } = await tab.send("DOM.getDocument")
    const { nodeId } = await tab.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: "input[type=file]",
    })
    await tab.send("DOM.setFileInputFiles", { nodeId, files: [receipt] })
    await tab.until(`Boolean(find1("Baca resit"))`)
    await shoot("photo", "Baca resit")
    await press("Baca resit")
    await tab.sleep(700)
    const scans = []
    for (let i = 0; i < 30; i++) {
      const shot = await tab.send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 88,
      })
      if (!(await tab.evaluate(`Boolean(find1("Membaca resit"))`))) break
      scans.push({ at: Date.now(), data: shot.data })
    }
    for (const [i, { data }] of scans.entries())
      await writeFile(
        join(folder, `${size}-scan-${String(i).padStart(2, "0")}.jpg`),
        Buffer.from(data, "base64")
      )
    marks.scan = { frames: scans.map(({ at }) => at - scans[0].at) }
    await tab.until(
      `document.querySelector("[name=amount], [inputmode=decimal]")?.value === "77.90"`,
      40
    )
    await shoot("read", "Simpan")
  }

  await writeFile(list, JSON.stringify({ ...screen, marks }, null, 2))
})
