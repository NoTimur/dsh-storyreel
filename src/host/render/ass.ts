/**
 * ASS caption and title authoring.
 *
 * Captions are burned by libass from a bundled font directory, which keeps
 * typography identical on every machine and lets the same file power the
 * in-studio script view. Word-level highlighting is expressed as a sequence
 * of identical full-line events where only the active word changes colour, so
 * the line never jumps between words.
 */
import type { Project, Scene } from '../../shared/types.ts'

export interface TimelineScene {
  scene: Scene
  start: number
  duration: number
}

export interface AssOptions {
  project: Project
  partIndex: number
  scenes: TimelineScene[]
  duration: number
  endCard?: {
    eyebrow: string
    title: string
    subtitle: string
  }
}

const ACCENT_FALLBACK = '#FFB347'

function assTime(seconds: number): string {
  const total = Math.max(0, seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = Math.floor(total % 60)
  const cs = Math.round((total - Math.floor(total)) * 100)
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(Math.min(99, cs)).padStart(2, '0')}`
}

/** RGB hex to ASS primary-colour notation (AABBGGRR). */
export function assColor(hex: string): string {
  const value = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : ACCENT_FALLBACK
  const r = value.slice(1, 3)
  const g = value.slice(3, 5)
  const b = value.slice(5, 7)
  return `&H00${b}${g}${r}&`.toUpperCase()
}

function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\{/g, '(').replace(/\}/g, ')').replace(/\r?\n/g, ' ')
}

/** Approximate wrap using the bundled Inter Bold advance width. */
function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const candidate = line === '' ? word : `${line} ${word}`
    if (candidate.length <= maxChars || line === '') {
      line = candidate
    } else {
      lines.push(line)
      line = word
    }
  }
  if (line !== '') lines.push(line)
  if (lines.length === 0) lines.push(text)
  // A caption longer than the line budget is scaled down by the caller, so a
  // hard fold here is only the last-resort overflow guard.
  if (lines.length > maxLines) {
    const folded = lines.slice(0, maxLines - 1)
    folded.push(lines.slice(maxLines - 1).join(' '))
    return folded
  }
  return lines
}

interface CaptionLayout {
  fontSize: number
  lines: string[]
}

function layoutCaption(text: string): CaptionLayout {
  const length = text.length
  const fontSize = length <= 26 ? 76 : length <= 44 ? 68 : length <= 70 ? 60 : length <= 100 ? 52 : 46
  const chars = Math.max(10, Math.floor(860 / (fontSize * 0.58)))
  return { fontSize, lines: wrap(text, chars, 3) }
}

function layoutTitle(text: string): { fontSize: number; lines: string[] } {
  const length = text.length
  const fontSize = length <= 14 ? 132 : length <= 26 ? 110 : length <= 42 ? 88 : 72
  const chars = Math.max(8, Math.floor(900 / (fontSize * 0.62)))
  return { fontSize, lines: wrap(text, chars, 3) }
}

/** Inline ASS override for one word, keeping the rest of the line white. */
function highlightWords(lines: string[], activeWord: number, accent: string): string {
  let index = 0
  const rendered = lines.map(line => line.split(' ').map(word => {
    const isActive = index === activeWord
    index += 1
    return isActive ? `{\\c${assColor(accent)}\\b1}${escapeText(word)}{\\c&H00FFFFFF&}` : escapeText(word)
  }).join(' '))
  return rendered.join('\\N')
}

/** Event body for one caption card with a word-level highlight track. */
function captionEvents(text: string, start: number, end: number, style: string, accent: string): string[] {
  const { fontSize, lines } = layoutCaption(text)
  const words = text.split(/\s+/).filter(Boolean)
  const weights = words.map(word => Math.max(2, word.replace(/[^\p{L}\p{N}]/gu, '').length + 1))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const duration = Math.max(0.4, end - start)
  const events: string[] = []
  let offset = 0
  words.forEach((_word, wordIndex) => {
    const share = (weights[wordIndex] ?? 1) / total
    const wordStart = start + duration * offset
    offset += share
    const wordEnd = wordIndex === words.length - 1 ? end : start + duration * offset
    if (wordEnd - wordStart < 0.04) return
    const body = `{\\fs${fontSize}}${highlightWords(lines, wordIndex, accent)}`
    events.push(`Dialogue: 0,${assTime(wordStart)},${assTime(wordEnd)},${style},,0,0,0,,${body}`)
  })
  return events
}

/** Full-frame scene title card. */
function titleEvents(scene: Scene, start: number, end: number): string[] {
  const title = scene.title
  if (title === undefined) return []
  const events: string[] = []
  const fade = '{\\fad(220,160)}'
  if (title.eyebrow !== undefined) {
    events.push(`Dialogue: 0,${assTime(start + 0.1)},${assTime(end - 0.1)},Eyebrow,,0,0,0,,${fade}{\\pos(540,720)}{\\fsp6}${escapeText(title.eyebrow.toUpperCase())}`)
  }
  const { fontSize, lines } = layoutTitle(title.text)
  const titleBody = lines.map(line => escapeText(line)).join('\\N')
  events.push(`Dialogue: 0,${assTime(start + 0.15)},${assTime(end - 0.12)},Title,,0,0,0,,${fade}{\\pos(540,930)}{\\fs${fontSize}}{\\t(0,650,\\fscx102\\fscy102)}${titleBody}`)
  if (title.subtitle !== undefined) {
    events.push(`Dialogue: 0,${assTime(start + 0.32)},${assTime(end - 0.1)},Subtitle,,0,0,0,,${fade}{\\pos(540,1185)}${escapeText(title.subtitle)}`)
  }
  return events
}

/** Build the complete ASS file for one part. */
export function buildAss(options: AssOptions): string {
  const { project, partIndex, scenes, duration, endCard } = options
  const accent = assColor(project.accent)
  const partCount = project.parts.length
  const part = project.parts[partIndex]
  const lines: string[] = [
    '[Script Info]',
    'ScriptType: v4.00+',
    'PlayResX: 1080',
    'PlayResY: 1920',
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    'YCbCr Matrix: TV.709',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Caption,Montserrat,64,&H00FFFFFF,&H00FFFFFF,&H000A0A12,&H90000000,1,0,0,0,100,100,0,0,1,5,3,2,100,100,270,1`,
    `Style: CaptionAccent,Montserrat,64,${accent},${accent},&H000A0A12,&H90000000,1,0,0,0,100,100,0,0,1,5,3,2,100,100,270,1`,
    `Style: Title,Archivo Black,110,&H00FFFFFF,&H00FFFFFF,&H000A0A12,&H90000000,0,0,0,0,100,100,0,0,1,6,4,5,70,70,0,1`,
    `Style: Subtitle,Montserrat,46,&H00F2F2F2,&H00F2F2F2,&H000A0A12,&H90000000,0,0,0,0,100,100,0,0,1,4,2,5,100,100,0,1`,
    `Style: Eyebrow,Montserrat,34,${accent},${accent},&H000A0A12,&H90000000,1,0,0,0,100,100,8,0,1,3,1,5,60,60,0,1`,
    `Style: PartBadge,Montserrat,30,${accent},${accent},&H000A0A12,&H90000000,1,0,0,0,100,100,3,0,1,3,1,8,60,60,96,1`,
    `Style: Handle,Montserrat,28,&H00D8D8D8,&H00D8D8D8,&H000A0A12,&H90000000,0,0,0,0,100,100,1,0,1,2,2,9,72,72,104,1`,
    `Style: EndTitle,Archivo Black,96,&H00FFFFFF,&H00FFFFFF,&H000A0A12,&H90000000,0,0,0,0,100,100,0,0,1,6,3,5,80,80,0,1`,
    `Style: EndSub,Montserrat,44,&H00F2F2F2,&H00F2F2F2,&H000A0A12,&H90000000,0,0,0,0,100,100,0,0,1,4,2,5,90,90,0,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ]

  if (part !== undefined) {
    const badgeText = partCount === 1 ? `PART ${partIndex + 1}` : `PART ${partIndex + 1} / ${partCount}`
    const badge = `{\\fad(360,360)}{\\fsp3}${badgeText}`
    lines.push(`Dialogue: 1,${assTime(0)},${assTime(duration)},PartBadge,,0,0,0,,${badge}`)
    lines.push(`Dialogue: 1,${assTime(0.4)},${assTime(duration)},Handle,,0,0,0,,{\\fad(400,400)}${escapeText(project.handle)}`)
  }

  for (const { scene, start, duration: sceneDuration } of scenes) {
    if (scene.title !== undefined) {
      lines.push(...titleEvents(scene, start, start + sceneDuration))
      continue
    }
    const captions = scene.captions
    if (captions.length === 0) continue
    const weights = captions.map(caption => Math.max(4, caption.split(/\s+/).length + 2))
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    const budget = Math.max(0.6, sceneDuration - 0.34)
    let offset = 0
    captions.forEach((caption, index) => {
      const share = (weights[index] ?? 1) / total
      const captionStart = start + 0.17 + budget * offset
      offset += share
      const captionEnd = index === captions.length - 1
        ? start + 0.17 + budget
        : start + 0.17 + budget * offset
      lines.push(...captionEvents(caption, captionStart, Math.max(captionStart + 0.45, captionEnd), 'Caption', project.accent))
    })
  }

  if (endCard !== undefined) {
    const endStart = Math.max(duration - 2.8, duration - 3.2)
    lines.push(`Dialogue: 2,${assTime(endStart + 0.1)},${assTime(duration)},Eyebrow,,0,0,0,,{\\fad(300,240)}{\\pos(540,720)}{\\fsp8}${escapeText(endCard.eyebrow.toUpperCase())}`)
    lines.push(`Dialogue: 2,${assTime(endStart + 0.22)},${assTime(duration)},EndTitle,,0,0,0,,{\\fad(300,260)}{\\pos(540,930)}{\\fs${layoutTitle(endCard.title).fontSize}}${layoutTitle(endCard.title).lines.map(escapeText).join('\\N')}`)
    lines.push(`Dialogue: 2,${assTime(endStart + 0.45)},${assTime(duration)},EndSub,,0,0,0,,{\\fad(300,260)}{\\pos(540,1190)}${escapeText(endCard.subtitle)}`)
  }

  return `${lines.join('\n')}\n`
}

/** Caption text for the studio's storyboard; mirrors the burn-in segmentation. */
export function sceneCaptionText(scene: Scene): string {
  if (scene.title !== undefined) return scene.title.text
  return scene.captions.join(' / ')
}
