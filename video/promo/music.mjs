// The music, composed and played by this file alone: no recording, sample or
// melody of anyone else is in it, so there is no licence to follow.
import { writeFileSync } from "node:fs"

const RATE = 48_000
const SCALE = [0, 2, 4, 5, 7, 9, 11]

/** The same seed always gives the same tune. */
const randomFrom = (seed) => () => {
  seed = (seed * 1_664_525 + 1_013_904_223) >>> 0
  return seed / 2 ** 32
}
const pitch = (degree, key, octave) =>
  440 *
  2 **
    ((SCALE[((degree % 7) + 7) % 7] +
      12 * (Math.floor(degree / 7) + octave) +
      key -
      9) /
      12)

/** `hits`: seconds at which something is pressed on screen. */
export function compose({ bpm, key, chords, seed }, seconds, hits, file) {
  const length = Math.ceil(seconds * RATE)
  const dry = [new Float32Array(length), new Float32Array(length)]
  const wet = new Float32Array(length)
  const random = randomFrom(seed)
  const beat = 60 / bpm
  const low = key > 6 ? key - 12 : key

  /** Adds one sound: `wave(t)` for `lasts` seconds. */
  const play = (at, lasts, volume, pan, echo, wave) => {
    const from = Math.round(at * RATE)
    const to = Math.min(length, from + Math.round(lasts * RATE))
    for (let i = Math.max(0, from); i < to; i++) {
      const value = volume * wave((i - from) / RATE)
      dry[0][i] += value * (1 - pan)
      dry[1][i] += value * (1 + pan)
      wet[i] += value * echo
    }
  }
  const turn = 2 * Math.PI
  // Soft mallet: a tone, a quick bright knock above it, and a fast fade.
  const mallet = (at, hz, volume, pan) =>
    play(at, 1.4, volume, pan, 0.5, (t) => {
      const attack = Math.min(1, t / 0.004)
      return (
        attack *
        (Math.sin(turn * hz * t) * Math.exp(-4.2 * t) +
          0.22 * Math.sin(turn * hz * 4 * t) * Math.exp(-16 * t))
      )
    })
  const pad = (at, hz, lasts, volume, pan) =>
    play(at, lasts + 0.8, volume, pan, 0.6, (t) => {
      const shape = Math.min(1, t / 0.7) * Math.min(1, (lasts + 0.8 - t) / 0.8)
      const drift = 0.003 * Math.sin(turn * 0.4 * t)
      return (
        shape *
        (Math.sin(turn * hz * t + drift * hz) +
          0.5 * Math.sin(turn * hz * 1.003 * t) +
          0.18 * Math.sin(turn * hz * 2 * t))
      )
    })
  const bass = (at, hz, lasts, volume) =>
    play(at, lasts, volume, 0, 0.05, (t) => {
      const shape =
        Math.min(1, t / 0.012) *
        Math.exp(-1.6 * t) *
        Math.min(1, (lasts - t) / 0.05)
      return (
        shape * (Math.sin(turn * hz * t) + 0.3 * Math.sin(turn * hz * 2 * t))
      )
    })
  const kick = (at, volume) =>
    play(
      at,
      0.32,
      volume,
      0,
      0.02,
      (t) =>
        Math.sin(turn * (48 * t + 5 * (1 - Math.exp(-28 * t)))) *
        Math.exp(-11 * t)
    )
  const noise = (at, lasts, volume, pan) => {
    let before = 0
    play(at, lasts, volume, pan, 0.2, (t) => {
      const now = random() * 2 - 1
      const bright = now - before
      before = now
      return bright * Math.exp((-6 * t) / lasts)
    })
  }

  const bars = Math.ceil(seconds / (beat * 4))
  const tune = Array.from({ length: 8 }, () => Math.floor(random() * 5))
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * beat * 4
    const root = chords[bar % chords.length]
    const isEnding = at > seconds - beat * 5
    for (const [i, step] of [0, 2, 4, 8].entries())
      pad(at, pitch(root + step, low, -1), beat * 4, 0.035, (i - 1.5) * 0.35)
    if (isEnding) {
      bass(at, pitch(root, low, -3), beat * 4, 0.2)
      continue
    }
    // It grows: mallets first, then bass, then the beat.
    for (let half = 0; half < 8; half++) {
      const step = [0, 4, 2, 7, 4, 9, 7, 4][half]
      if (half % 2 === 0 || random() > 0.25)
        mallet(
          at + (half * beat) / 2,
          pitch(root + step, low, 0),
          half % 4 === 0 ? 0.085 : 0.055,
          half % 2 ? 0.4 : -0.4
        )
    }
    if (bar >= 1) {
      bass(at, pitch(root, low, -3), beat * 1.4, 0.24)
      bass(at + beat * 1.5, pitch(root, low, -3), beat * 0.45, 0.16)
      bass(at + beat * 2.5, pitch(root + 4, low, -3), beat * 1.2, 0.18)
    }
    if (bar >= 2) {
      for (let count = 0; count < 4; count++) {
        if (count % 2 === 0) kick(at + count * beat, 0.34)
        else noise(at + count * beat, 0.13, 0.05, 0.1)
        noise(at + (count + 0.5) * beat, 0.04, 0.03, -0.25)
      }
      if (bar % 2 === 0)
        for (const [i, note] of tune.slice(0, 4).entries())
          mallet(
            at + [0, 1.5, 2, 3][i] * beat,
            pitch(root + [4, 7, 9, 11, 2][note], low, 1),
            0.05,
            0.15
          )
    }
  }
  for (const at of hits)
    play(
      at,
      0.16,
      0.2,
      0,
      0.3,
      (t) =>
        Math.sin(turn * (900 * t - 1400 * t * t)) *
        Math.min(1, t / 0.002) *
        Math.exp(-38 * t)
    )

  // A small room: four echoes that feed themselves, for each side.
  const sides = [
    [1687, 1601, 2053, 2251],
    [1733, 1559, 1999, 2311],
  ].map((delays, side) => {
    const out = dry[side]
    for (const delay of delays) {
      const line = new Float32Array(delay)
      let soft = 0
      for (let i = 0; i < length; i++) {
        const heard = line[i % delay]
        soft = heard * 0.6 + soft * 0.4
        line[i % delay] = wet[i] + soft * 0.8
        out[i] += heard * 0.16
      }
    }
    return out
  })

  const data = Buffer.alloc(44 + length * 4)
  data.write("RIFF", 0)
  data.writeUInt32LE(36 + length * 4, 4)
  data.write("WAVEfmt ", 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(2, 22)
  data.writeUInt32LE(RATE, 24)
  data.writeUInt32LE(RATE * 4, 28)
  data.writeUInt16LE(4, 32)
  data.writeUInt16LE(16, 34)
  data.write("data", 36)
  data.writeUInt32LE(length * 4, 40)
  for (let i = 0; i < length; i++) {
    const left = seconds - i / RATE
    const fade = Math.min(1, left / 2.2)
    for (const side of [0, 1])
      data.writeInt16LE(
        Math.round(Math.tanh(sides[side][i] * 0.9 * fade) * 32_000),
        44 + i * 4 + side * 2
      )
  }
  writeFileSync(file, data)
}
