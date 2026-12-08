/**
 * Voiceover for a story part.
 *
 * Edge's Read Aloud neural voices are the primary narrator because they carry
 * emotion without an API key. A local flite voice is the offline fallback; if
 * both fail the part still renders with score and sound design, plus a warning
 * that the studio shows next to the video.
 */
import { createHash } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import type { Part, Project, Scene, VoiceRender } from '../../shared/types.ts'
import { ffmpeg, ffprobe } from './ffmpeg.ts'

export interface NarrationClip {
  sceneId: string
  file: string
  text: string
  duration: number
}

export interface NarrationResult {
  clips: Map<string, NarrationClip>
  voice: VoiceRender
}

const VOICE_SAMPLE_RATE = 48_000
const EDGE_TIMEOUT_MS = 10_000

function hashText(value: string): string {
  return createHash('sha1').update(value).digest('hex').slice(0, 20)
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

async function probeDuration(file: string): Promise<number> {
  const output = await ffprobe([
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=nw=1:nk=1',
    file,
  ])
  const duration = Number.parseFloat(output.trim())
  if (!Number.isFinite(duration) || duration <= 0) throw new Error(`voiceover has no duration: ${file}`)
  return Math.round(duration * 100) / 100
}

/** Join written fragments without creating doubled punctuation. */
function joinSentences(parts: Array<string | undefined>): string {
  const kept = parts.map(part => part?.trim() ?? '').filter(part => part !== '')
  return kept.map((part, index) => {
    const needsStop = index < kept.length - 1 && !/[.!?]$/.test(part)
    return needsStop ? `${part}.` : part
  }).join(' ')
}

/** Text the narrator reads for one scene. */
export function narrationForScene(scene: Scene): string | undefined {
  if (scene.narration !== undefined && scene.narration.trim() !== '') return scene.narration
  if (scene.title !== undefined) return joinSentences([scene.title.text, scene.title.subtitle])
  return scene.captions.length === 0 ? undefined : joinSentences(scene.captions)
}

/** Synthesize one line with Edge and convert it to the 48 kHz mix format. */
async function edgeLine(text: string, target: string, voiceName: string, rate: number, signal?: AbortSignal): Promise<void> {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: EDGE_TIMEOUT_MS, synthesisTimeoutMs: 45_000 })
  const temporary = `${target}.webm`
  try {
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS)
    const { audioStream } = await tts.toStream(escapeXml(text), { rate, pitch: '+0Hz' })
    const chunks: Buffer[] = []
    await new Promise<void>((resolve, reject) => {
      let settled = false
      const finish = (error?: Error): void => {
        if (settled) return
        settled = true
        if (error === undefined) resolve()
        else reject(error)
      }
      audioStream.on('data', (chunk: Buffer) => chunks.push(chunk))
      audioStream.on('end', () => finish())
      audioStream.on('close', () => finish())
      audioStream.on('error', error => finish(error instanceof Error ? error : new Error(String(error))))
      signal?.addEventListener('abort', () => {
        tts.close()
        finish(new Error('render cancelled'))
      }, { once: true })
    })
    if (chunks.length === 0) throw new Error('Edge returned an empty voiceover stream')
    await writeFile(temporary, Buffer.concat(chunks))
    await ffmpeg(['-i', temporary, '-ar', String(VOICE_SAMPLE_RATE), '-ac', '2', '-c:a', 'pcm_s16le', target], { signal })
  } finally {
    tts.close()
    await rm(temporary, { force: true }).catch(() => undefined)
  }
}

/** Synthesize one line with ffmpeg's bundled flite (offline, robotic but warm). */
async function fliteLine(text: string, target: string, voiceName: string, signal?: AbortSignal): Promise<void> {
  const textFile = `${target}.txt`
  const voice = ['slt', 'kal', 'awb', 'rms'].includes(voiceName) ? voiceName : 'slt'
  try {
    await writeFile(textFile, text, 'utf8')
    await ffmpeg([
      '-f', 'lavfi',
      '-i', `flite=textfile=${textFile}:voice=${voice}`,
      '-ar', String(VOICE_SAMPLE_RATE),
      '-ac', '2',
      '-c:a', 'pcm_s16le',
      target,
    ], { signal })
  } finally {
    await rm(textFile, { force: true }).catch(() => undefined)
  }
}

/**
 * Synthesize every spoken line of a part, caching each line by its exact text
 * and voice settings so re-renders do not hit the network again.
 */
export async function prepareNarration(
  project: Project,
  part: Part,
  projectDir: string,
  signal?: AbortSignal,
  onProgress?: (done: number, total: number) => void | Promise<void>,
): Promise<NarrationResult> {
  const settings = project.voice
  if (settings.provider === 'none') {
    return { clips: new Map(), voice: { provider: 'none', lines: 0 } }
  }
  const scenes = part.scenes.filter(scene => narrationForScene(scene) !== undefined)
  if (scenes.length === 0) {
    return { clips: new Map(), voice: { provider: 'none', lines: 0 } }
  }

  const voiceDir = join(projectDir, 'voice')
  await mkdir(voiceDir, { recursive: true })
  const clips = new Map<string, NarrationClip>()
  const warnings: string[] = []
  let usedProvider: 'edge' | 'flite' | 'none' = 'none'
  let edgeBlocked = settings.provider === 'flite'

  let processed = 0
  for (const scene of scenes) {
    if (signal?.aborted === true) throw new Error('render cancelled')
    const text = narrationForScene(scene)!
    const cacheKey = hashText(`${settings.provider}/${settings.name}/${settings.rate}/${text}`)
    const file = join(voiceDir, `${cacheKey}.wav`)
    try {
      try {
        await probeDuration(file)
        usedProvider = usedProvider === 'none' ? (settings.provider === 'flite' ? 'flite' : 'edge') : usedProvider
      } catch {
        let synthesized = false
        if (!edgeBlocked) {
          try {
            await edgeLine(text, file, settings.name, settings.rate, signal)
            synthesized = true
            usedProvider = 'edge'
          } catch (error) {
            edgeBlocked = true
            const message = error instanceof Error ? error.message : String(error)
            warnings.push(`Neural voice unavailable (${message.slice(0, 160)}); using local flite.`)
          }
        }
        if (!synthesized && settings.provider !== 'edge') {
          try {
            await fliteLine(text, file, settings.name, signal)
            usedProvider = 'flite'
            synthesized = true
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            warnings.push(`Local voice failed (${message.slice(0, 160)}).`)
          }
        } else if (!synthesized && settings.provider === 'edge') {
          try {
            await fliteLine(text, file, settings.name, signal)
            usedProvider = 'flite'
            synthesized = true
            warnings.push('Neural voice unavailable; used the local flite voice.')
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            warnings.push(`Voice failed (${message.slice(0, 160)}).`)
          }
        }
        if (!synthesized) continue
      }
      const duration = await probeDuration(file)
      clips.set(scene.id, { sceneId: scene.id, file, text, duration })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      warnings.push(`Voice line failed (${message.slice(0, 160)}).`)
    }
    processed += 1
    await onProgress?.(processed, scenes.length)
  }

  const warning = [...new Set(warnings)].join(' ')
  return {
    clips,
    voice: {
      provider: usedProvider,
      ...usedProvider === 'none' ? {} : { name: usedProvider === 'flite' ? (['slt', 'kal', 'awb', 'rms'].includes(settings.name) ? settings.name : 'slt') : settings.name },
      lines: clips.size,
      ...warning === '' ? {} : { warning },
    },
  }
}
