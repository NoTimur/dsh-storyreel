/**
 * A small procedural sound designer for StoryReel.
 *
 * A part gets one continuous bed: a minor-key drone, slow pads, a pulse, and
 * scene-timed practical cues (blackout drop, flicker, whoosh, heartbeat…).
 * Everything is synthesized locally, so a story video never depends on a
 * sample pack, a network call, or a licence.
 */
import { writeFile } from 'node:fs/promises'
import type { PaletteName, SfxName } from '../../shared/types.ts'

export interface SoundCue {
  time: number
  sfx: SfxName[]
}

export interface SoundOptions {
  duration: number
  palette: PaletteName
  partIndex: number
  cues: SoundCue[]
  /** Whether the part ends on a resolved, hopeful chord. */
  resolve: boolean
}

const SAMPLE_RATE = 48_000
const TAU = Math.PI * 2

type StereoBuffer = { left: Float32Array; right: Float32Array }

function bufferFor(duration: number): StereoBuffer {
  const length = Math.ceil(duration * SAMPLE_RATE)
  return { left: new Float32Array(length), right: new Float32Array(length) }
}

function addSample(buffer: StereoBuffer, index: number, value: number, pan: number): void {
  if (index < 0 || index >= buffer.left.length) return
  const left = Math.cos((pan + 1) * Math.PI / 4)
  const right = Math.sin((pan + 1) * Math.PI / 4)
  buffer.left[index] = (buffer.left[index] ?? 0) + value * left
  buffer.right[index] = (buffer.right[index] ?? 0) + value * right
}

function envelope(t: number, attack: number, release: number, duration: number): number {
  if (t < 0 || t > duration) return 0
  const inGain = attack <= 0 ? 1 : Math.min(1, t / attack)
  const outGain = release <= 0 ? 1 : Math.min(1, (duration - t) / release)
  return Math.max(0, Math.min(inGain, outGain))
}

/** Add a sine with an exponential decay envelope. */
function tone(
  buffer: StereoBuffer,
  start: number,
  duration: number,
  frequency: number,
  amplitude: number,
  options: { attack?: number; release?: number; pan?: number; sweepTo?: number; harmonics?: number } = {},
): void {
  const first = Math.max(0, Math.floor(start * SAMPLE_RATE))
  const last = Math.min(buffer.left.length, Math.ceil((start + duration) * SAMPLE_RATE))
  const attack = options.attack ?? 0.01
  const release = options.release ?? Math.min(0.4, duration * 0.6)
  const pan = options.pan ?? 0
  let phase = 0
  for (let i = first; i < last; i += 1) {
    const t = (i - first) / SAMPLE_RATE
    const progress = t / duration
    const freq = options.sweepTo === undefined
      ? frequency
      : frequency * Math.pow(options.sweepTo / frequency, Math.min(1, progress))
    phase += (TAU * freq) / SAMPLE_RATE
    const gain = envelope(t, attack, release, duration)
    let sample = Math.sin(phase)
    if (options.harmonics !== undefined) sample += Math.sin(phase * 2) * options.harmonics
    addSample(buffer, i, sample * amplitude * gain, pan)
  }
}

/** Filtered noise burst with a moving one-pole low-pass. */
function noise(
  buffer: StereoBuffer,
  start: number,
  duration: number,
  amplitude: number,
  options: { attack?: number; release?: number; pan?: number; cutoffFrom?: number; cutoffTo?: number; seed?: number } = {},
): void {
  const first = Math.max(0, Math.floor(start * SAMPLE_RATE))
  const last = Math.min(buffer.left.length, Math.ceil((start + duration) * SAMPLE_RATE))
  const attack = options.attack ?? 0.01
  const release = options.release ?? Math.min(0.5, duration * 0.7)
  const cutoffFrom = options.cutoffFrom ?? 1200
  const cutoffTo = options.cutoffTo ?? cutoffFrom
  const pan = options.pan ?? 0
  let low = 0
  let seed = (options.seed ?? 1) >>> 0
  for (let i = first; i < last; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const white = (seed / 4294967296) * 2 - 1
    const t = (i - first) / SAMPLE_RATE
    const progress = t / duration
    const cutoff = cutoffFrom * Math.pow(cutoffTo / cutoffFrom, Math.min(1, progress))
    const alpha = Math.min(0.98, Math.max(0.01, (TAU * cutoff) / SAMPLE_RATE))
    low += alpha * (white - low)
    addSample(buffer, i, low * amplitude * envelope(t, attack, release, duration), pan)
  }
}

/** Two-stage heartbeat. */
function heartbeat(buffer: StereoBuffer, start: number, amplitude: number): void {
  tone(buffer, start, 0.42, 62, amplitude, { attack: 0.006, release: 0.4, sweepTo: 38, harmonics: 0.25 })
  tone(buffer, start + 0.24, 0.34, 54, amplitude * 0.62, { attack: 0.006, release: 0.32, sweepTo: 34 })
}

function cue(buffer: StereoBuffer, sfx: SfxName, start: number): void {
  switch (sfx) {
    case 'blackout':
      tone(buffer, start, 1.6, 92, 0.38, { attack: 0.005, release: 1.5, sweepTo: 24, harmonics: 0.4 })
      noise(buffer, start, 0.5, 0.2, { attack: 0.002, release: 0.48, cutoffFrom: 3400, cutoffTo: 200, seed: start * 1000 + 7 })
      tone(buffer, start, 0.22, 180, 0.12, { attack: 0.002, release: 0.2, sweepTo: 60 })
      break
    case 'flicker':
      for (let i = 0; i < 4; i += 1) {
        noise(buffer, start + i * 0.085, 0.045, 0.16, { attack: 0.002, release: 0.04, cutoffFrom: 7000, cutoffTo: 2000, seed: 11 + i })
        tone(buffer, start + i * 0.085, 0.035, 1900, 0.05, { attack: 0.001, release: 0.03 })
      }
      break
    case 'whoosh':
      noise(buffer, start, 0.95, 0.24, { attack: 0.16, release: 0.6, cutoffFrom: 300, cutoffTo: 6000, pan: -0.3 })
      noise(buffer, start + 0.08, 0.8, 0.12, { attack: 0.1, release: 0.6, cutoffFrom: 500, cutoffTo: 3000, pan: 0.35 })
      break
    case 'impact':
      tone(buffer, start, 1.1, 78, 0.42, { attack: 0.003, release: 1.05, sweepTo: 26, harmonics: 0.5 })
      noise(buffer, start, 0.35, 0.2, { attack: 0.002, release: 0.33, cutoffFrom: 2600, cutoffTo: 120 })
      break
    case 'alarm':
      for (let i = 0; i < 6; i += 1) {
        tone(buffer, start + i * 0.42, 0.2, i % 2 === 0 ? 880 : 660, 0.055, { attack: 0.01, release: 0.06, pan: 0.15 })
      }
      break
    case 'riser':
      noise(buffer, start, 2.4, 0.2, { attack: 1.9, release: 0.35, cutoffFrom: 220, cutoffTo: 7200 })
      tone(buffer, start, 2.4, 90, 0.12, { attack: 1.8, release: 0.4, sweepTo: 180 })
      break
    case 'click':
      noise(buffer, start, 0.06, 0.18, { attack: 0.001, release: 0.055, cutoffFrom: 9000, cutoffTo: 4000 })
      tone(buffer, start, 0.05, 2400, 0.05, { attack: 0.001, release: 0.045 })
      break
    case 'wind':
      noise(buffer, start, 3.2, 0.14, { attack: 1.1, release: 1.4, cutoffFrom: 280, cutoffTo: 900, pan: -0.25 })
      noise(buffer, start + 0.4, 2.6, 0.08, { attack: 0.8, release: 1.2, cutoffFrom: 500, cutoffTo: 340, pan: 0.3 })
      break
    case 'dawn':
      tone(buffer, start, 4.2, 146.83, 0.12, { attack: 1.4, release: 2.4, harmonics: 0.2 })
      tone(buffer, start + 0.1, 4.2, 220, 0.08, { attack: 1.6, release: 2.2 })
      tone(buffer, start + 0.2, 4.2, 293.66, 0.06, { attack: 1.8, release: 2.0 })
      break
    case 'heartbeat':
      heartbeat(buffer, start, 0.26)
      break
  }
}

const CHORDS: number[][] = [
  [146.83, 174.61, 220.0],
  [116.54, 146.83, 174.61],
  [130.81, 164.81, 196.0],
  [98.0, 123.47, 146.83],
]

/** Synthesis settings per colour world; the story's mood influences register and pace. */
function worldTone(palette: PaletteName): { root: number; pulse: number; pad: number; noise: number } {
  switch (palette) {
    case 'dawn': return { root: 73.42, pulse: 0.2, pad: 2.4, noise: 0.35 }
    case 'ember': return { root: 65.41, pulse: 1, pad: 1.2, noise: 1 }
    case 'cold': return { root: 55, pulse: 0.7, pad: 1.6, noise: 0.9 }
    case 'emergency': return { root: 61.74, pulse: 1.3, pad: 0.7, noise: 1.2 }
    case 'noir': return { root: 58.27, pulse: 0.8, pad: 1.1, noise: 0.8 }
    default: return { root: 73.42, pulse: 0.9, pad: 1.3, noise: 0.85 }
  }
}

/** Build one part's audio bed and return its WAV bytes. */
export function renderSoundBed(options: SoundOptions): Buffer {
  const duration = Math.max(1, options.duration)
  const buffer = bufferFor(duration)
  const toneWorld = worldTone(options.palette)
  const root = toneWorld.root
  const length = buffer.left.length

  // A constant, almost subaudible room tone makes the mix feel recorded.
  noise(buffer, 0, duration, 0.028 * toneWorld.noise, { attack: 0.8, release: 0.8, cutoffFrom: 160, cutoffTo: 120, pan: -0.1, seed: 41 })
  noise(buffer, 0, duration, 0.016 * toneWorld.noise, { attack: 1.2, release: 1.2, cutoffFrom: 900, cutoffTo: 500, pan: 0.25, seed: 73 })

  // Drone: root + fifth, slowly breathing.
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE
    const swell = 0.55 + 0.45 * Math.sin(t * 0.12)
    const value = Math.sin(TAU * root * t) * 0.055 * swell
      + Math.sin(TAU * root * 1.5 * t + 0.4) * 0.03 * swell
      + Math.sin(TAU * root * 0.5 * t) * 0.02
    addSample(buffer, i, value, Math.sin(t * 0.05) * 0.3)
  }

  // Pads: an eight-bar loop, with the final chord resolving on a dawn palette.
  const chordLength = 8
  const chordCount = Math.ceil(duration / chordLength)
  for (let chordIndex = 0; chordIndex < chordCount; chordIndex += 1) {
    const start = chordIndex * chordLength
    const chord = CHORDS[chordIndex % CHORDS.length] ?? CHORDS[0]!
    const resolving = options.resolve && chordIndex === chordCount - 1
    for (const [voice, frequency] of chord.entries()) {
      tone(buffer, start, Math.min(chordLength + 1.6, duration - start), frequency, 0.038 * toneWorld.pad, {
        attack: 2.2, release: 2.4, pan: (voice - 1) * 0.35, harmonics: 0.12,
      })
      tone(buffer, start, Math.min(chordLength + 1.6, duration - start), frequency * 2, 0.012 * toneWorld.pad, {
        attack: 3.2, release: 2.6, pan: (1 - voice) * 0.4,
      })
    }
    if (resolving) {
      tone(buffer, start, Math.min(6, duration - start), root * 4, 0.03, { attack: 2.4, release: 3.2 })
    }
  }

  // A soft pulse carries tension but never competes with dialogue.
  const beat = 1.35 / Math.max(0.5, toneWorld.pulse)
  for (let time = 1.2; time < duration - 1.6; time += beat) {
    if (options.palette === 'dawn') break
    tone(buffer, time, 0.5, 54, 0.035 * toneWorld.pulse, { attack: 0.01, release: 0.46, sweepTo: 36 })
  }

  for (const cueItem of options.cues) {
    for (const sfx of cueItem.sfx) cue(buffer, sfx, cueItem.time)
  }

  // Intro atmosphere and end fade.
  const fade = 0.9
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE
    const gain = Math.min(1, t / fade) * Math.min(1, Math.max(0, duration - t) / fade)
    buffer.left[i] = (buffer.left[i] ?? 0) * gain
    buffer.right[i] = (buffer.right[i] ?? 0) * gain
  }

  return wav(buffer)
}

function wav(buffer: StereoBuffer): Buffer {
  const frames = buffer.left.length
  const dataSize = frames * 4
  const output = Buffer.alloc(44 + dataSize)
  output.write('RIFF', 0, 'ascii')
  output.writeUInt32LE(36 + dataSize, 4)
  output.write('WAVE', 8, 'ascii')
  output.write('fmt ', 12, 'ascii')
  output.writeUInt32LE(16, 16)
  output.writeUInt16LE(1, 20)
  output.writeUInt16LE(2, 22)
  output.writeUInt32LE(SAMPLE_RATE, 24)
  output.writeUInt32LE(SAMPLE_RATE * 4, 28)
  output.writeUInt16LE(4, 32)
  output.writeUInt16LE(16, 34)
  output.write('data', 36, 'ascii')
  output.writeUInt32LE(dataSize, 40)
  let peak = 0
  for (let i = 0; i < frames; i += 1) {
    peak = Math.max(peak, Math.abs(buffer.left[i] ?? 0), Math.abs(buffer.right[i] ?? 0))
  }
  const gain = peak > 0.001 ? 0.72 / peak : 1
  for (let i = 0; i < frames; i += 1) {
    const left = Math.max(-1, Math.min(1, (buffer.left[i] ?? 0) * gain))
    const right = Math.max(-1, Math.min(1, (buffer.right[i] ?? 0) * gain))
    output.writeInt16LE(Math.round(left * 32767), 44 + i * 4)
    output.writeInt16LE(Math.round(right * 32767), 46 + i * 4)
  }
  return output
}

/** Write a WAV bed to disk. */
export async function writeSoundBed(file: string, options: SoundOptions): Promise<void> {
  await writeFile(file, renderSoundBed(options))
}
