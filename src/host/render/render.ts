/** Part renderer: SVG stills -> camera clips -> one cut -> captions + sound. */
import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import type { Part, Project, RenderRecord, Scene } from '../../shared/types.ts'
import { buildAss, type TimelineScene } from './ass.ts'
import { renderSoundBed } from './audio.ts'
import { prepareNarration, type NarrationResult } from './voice.ts'
import { ffmpeg, assertFfmpeg } from './ffmpeg.ts'
import { renderSceneSvg } from './svg.ts'

const END_CARD_SECONDS = 2.8
const FPS = 30
const WIDTH = 1080
const HEIGHT = 1920

export interface RenderPartOptions {
  project: Project
  part: Part
  /** Absolute project directory. */
  projectDir: string
  signal?: AbortSignal
  onProgress?: (progress: number, stage: string) => void | Promise<void>
}

export interface RenderProduct {
  record: RenderRecord
  /** Final on-screen duration of each scene after narration timing. */
  sceneDurations: Record<string, number>
  videoPath: string
  posterPath: string
  assPath: string
  srtPath: string
}

function assetsFontsDir(): string {
  const here = dirname(fileURLToPath(import.meta.url))
  for (const candidate of [
    join(here, '../assets/fonts'),
    join(here, '../../assets/fonts'),
    join(here, '../../../assets/fonts'),
  ]) {
    if (existsSync(candidate)) return candidate
  }
  throw new Error('StoryReel assets/fonts are missing from the installed package')
}

/** Escape a path for use as an ffmpeg filter option value. */
function filterPath(path: string): string {
  return path.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'")
}

/** Camera move expressed as zoompan expressions. */
function cameraFilter(scene: Scene, frames: number): string {
  const last = Math.max(1, frames - 1)
  const centerX = '(iw-iw/zoom)/2'
  const centerY = '(ih-ih/zoom)/2'
  switch (scene.camera) {
    case 'pull-out':
      return `zoompan=z='1.12-0.10*on/${last}':x='${centerX}':y='${centerY}':d=${frames}:s=${WIDTH}x${HEIGHT}:fps=${FPS}`
    case 'pan-left':
      return `zoompan=z='1.08':x='(iw-iw/zoom)*(0.66-0.32*on/${last})':y='${centerY}':d=${frames}:s=${WIDTH}x${HEIGHT}:fps=${FPS}`
    case 'pan-right':
      return `zoompan=z='1.08':x='(iw-iw/zoom)*(0.34+0.32*on/${last})':y='${centerY}':d=${frames}:s=${WIDTH}x${HEIGHT}:fps=${FPS}`
    case 'drift-up':
      return `zoompan=z='1.08':x='${centerX}':y='(ih-ih/zoom)*(0.70-0.38*on/${last})':d=${frames}:s=${WIDTH}x${HEIGHT}:fps=${FPS}`
    case 'static':
      return `zoompan=z='1.03':x='${centerX}':y='${centerY}':d=${frames}:s=${WIDTH}x${HEIGHT}:fps=${FPS}`
    default:
      return `zoompan=z='1.02+0.11*on/${last}':x='${centerX}':y='(ih-ih/zoom)*(0.50-0.06*on/${last})':d=${frames}:s=${WIDTH}x${HEIGHT}:fps=${FPS}`
  }
}

function gradeFilter(scene: Scene): string {
  if (scene.variant === 'blackout') return 'eq=contrast=1.06:brightness=0.022:saturation=0.94'
  if (scene.variant === 'emergency') return 'eq=contrast=1.08:brightness=0.014:saturation=0.9'
  const palette = scene.palette
  const grade = palette === 'noir'
    ? 'eq=contrast=1.14:saturation=0.86:brightness=-0.012'
    : palette === 'ember'
      ? 'eq=contrast=1.06:saturation=1.08:brightness=-0.004'
      : palette === 'dawn'
        ? 'eq=contrast=1.02:saturation=1.12:brightness=0.008'
        : palette === 'emergency'
          ? 'eq=contrast=1.12:saturation=0.88:brightness=-0.01'
          : palette === 'cold'
            ? 'eq=contrast=1.06:saturation=0.94'
            : 'eq=contrast=1.08:saturation=1.02:brightness=-0.008'
  return grade
}

async function renderStill(scene: Scene, project: Project, file: string): Promise<void> {
  const svg = renderSceneSvg(scene, project)
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(file)
}

async function renderClip(
  scene: Scene,
  project: Project,
  still: string,
  output: string,
  fadeIn: 'none' | 'black' | 'white',
  fadeOut: boolean,
  signal: AbortSignal | undefined,
): Promise<void> {
  const frames = Math.max(2, Math.round(scene.duration * FPS))
  const filters = [
    'scale=1620:2880:flags=lanczos',
    cameraFilter(scene, frames),
    gradeFilter(scene),
    'noise=alls=2:allf=t',
  ].filter(Boolean)
  if (scene.fx.includes('flicker')) {
    // A slow practical-light wobble; the expression is evaluated per frame.
    filters.push("eq=brightness='0.014*sin(2*PI*t*7)+0.008*sin(2*PI*t*17)':eval=frame")
  }
  if (fadeIn === 'black') filters.push('fade=t=in:st=0:d=0.35')
  if (fadeIn === 'white') filters.push('fade=t=in:st=0:d=0.10:color=white')
  if (fadeOut) filters.push(`fade=t=out:st=${Math.max(0, scene.duration - 0.36).toFixed(2)}:d=0.36`)
  filters.push('format=yuv420p')
  await ffmpeg([
    '-i', still,
    '-vf', filters.join(','),
    '-frames:v', String(frames),
    '-r', String(FPS),
    '-an',
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '18',
    '-pix_fmt', 'yuv420p',
    output,
  ], { signal })
}

/** A small end card scene reused for every part; text is added by ASS. */
function endCardScene(project: Project): Scene {
  return {
    id: 'end-card',
    duration: END_CARD_SECONDS,
    set: 'abstract',
    variant: 'end',
    props: ['particles'],
    palette: project.palette,
    camera: 'pull-out',
    fx: ['grain'],
    captions: [],
    sfx: [],
    transition: 'fade',
  }
}

function srtTime(seconds: number): string {
  const total = Math.max(0, seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = Math.floor(total % 60)
  const ms = Math.round((total - Math.floor(total)) * 1000)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(Math.min(999, ms)).padStart(3, '0')}`
}

/** Plain SRT sidecar for platform uploads and accessibility. */
function buildSrt(timeline: TimelineScene[]): string {
  const lines: string[] = []
  let index = 1
  for (const { scene, start, duration } of timeline) {
    if (scene.title !== undefined) {
      lines.push(String(index), `${srtTime(start + 0.1)} --> ${srtTime(start + duration - 0.1)}`, scene.title.text, '')
      index += 1
      continue
    }
    if (scene.captions.length === 0) continue
    const weights = scene.captions.map(caption => Math.max(4, caption.split(/\s+/).length + 2))
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    const budget = Math.max(0.6, duration - 0.34)
    let offset = 0
    scene.captions.forEach((caption, captionIndex) => {
      const share = (weights[captionIndex] ?? 1) / total
      const from = start + 0.17 + budget * offset
      offset += share
      const to = captionIndex === scene.captions.length - 1 ? start + 0.17 + budget : start + 0.17 + budget * offset
      lines.push(String(index), `${srtTime(from)} --> ${srtTime(Math.max(from + 0.4, to))}`, caption, '')
      index += 1
    })
  }
  return `${lines.join('\n').trimEnd()}\n`
}

/** Place every narration clip on the part timeline and mix them to one WAV. */
async function writeVoiceTrack(
  timeline: TimelineScene[],
  narration: NarrationResult,
  file: string,
  total: number,
  signal?: AbortSignal,
): Promise<boolean> {
  const entries = timeline
    .map(item => ({ clip: narration.clips.get(item.scene.id), start: item.start }))
    .filter((entry): entry is { clip: NonNullable<ReturnType<NarrationResult['clips']['get']>>; start: number } => entry.clip !== undefined)
  if (entries.length === 0) return false
  const args: string[] = []
  for (const entry of entries) args.push('-i', entry.clip.file)
  const filters = entries.map((entry, index) => {
    const delay = Math.max(0, Math.round((entry.start + 0.18) * 1000))
    return `[${index}:a]adelay=${delay}|${delay}[v${index}]`
  })
  const mixInputs = entries.map((_entry, index) => `[v${index}]`).join('')
  filters.push(`${mixInputs}amix=inputs=${entries.length}:normalize=0:duration=longest[voice]`)
  args.push(
    '-filter_complex', filters.join(';'),
    '-map', '[voice]',
    '-t', total.toFixed(3),
    '-ar', '48000',
    '-ac', '2',
    '-c:a', 'pcm_s16le',
    file,
  )
  await ffmpeg(args, { signal })
  return true
}

/** Render one part and return its files. The caller owns part status bookkeeping. */
export async function renderPart(options: RenderPartOptions): Promise<RenderProduct> {
  const { project, part, projectDir, signal } = options
  const onProgress = options.onProgress ?? (() => undefined)
  if (part.scenes.length === 0) throw new Error(`part "${part.title}" has no scenes; write the script first`)
  await assertFfmpeg()

  const rendersDir = join(projectDir, 'renders')
  const work = join(rendersDir, `.work-${part.id}-${Date.now()}`)
  await mkdir(work, { recursive: true })
  const base = `${part.id}`
  const assPath = join(rendersDir, `${base}.ass`)
  const srtPath = join(rendersDir, `${base}.srt`)
  const videoPath = join(rendersDir, `${base}.mp4`)
  const posterPath = join(rendersDir, `${base}.poster.jpg`)
  const soundPath = join(work, 'bed.wav')
  const voicePath = join(work, 'voice.wav')
  const fonts = assetsFontsDir()
  try {
    await onProgress(2, 'Recording voiceover')
    const narration = await prepareNarration(project, part, projectDir, signal, async (done, total) => {
      await onProgress(2 + Math.round((done / Math.max(1, total)) * 6), `Recording voiceover ${done}/${total}`)
    })
    // A spoken line can outlast its authored scene; give it room instead of
    // cutting the narrator off. This also stretches the captions and camera.
    const narratedScenes = part.scenes.map(scene => {
      const clip = narration.clips.get(scene.id)
      if (clip === undefined) return scene
      return { ...scene, duration: Math.min(20, Math.max(scene.duration, Math.round((clip.duration + 0.45) * 10) / 10)) }
    })
    const scenesTotal = narratedScenes.reduce((sum, scene) => sum + scene.duration, 0)
    const total = scenesTotal + END_CARD_SECONDS
    const timeline: TimelineScene[] = []
    let cursor = 0
    for (const scene of narratedScenes) {
      timeline.push({ scene, start: cursor, duration: scene.duration })
      cursor += scene.duration
    }
    await onProgress(8, narration.voice.lines === 0 ? 'Score only' : 'Voiceover ready')

    const nextPart = project.parts[project.parts.indexOf(part) + 1]
    const endCard = nextPart === undefined
      ? { eyebrow: 'The end', title: project.title, subtitle: project.parts.length === 1 ? 'A StoryReel short.' : 'All parts are waiting in the studio.' }
      : { eyebrow: 'Next time', title: nextPart.title, subtitle: `Part ${project.parts.indexOf(nextPart) + 1} of ${project.parts.length} · Follow for the rest` }
    const ass = buildAss({ project, partIndex: project.parts.indexOf(part), scenes: timeline, duration: total, endCard })
    await writeFile(assPath, ass, 'utf8')
    await writeFile(srtPath, buildSrt(timeline), 'utf8')
    await onProgress(4, 'Writing captions')

    const cues = timeline.map(item => ({ time: item.start, sfx: item.scene.sfx }))
    cues.push({ time: Math.max(0, total - END_CARD_SECONDS + 0.05), sfx: nextPart === undefined ? ['dawn'] : ['whoosh', 'riser'] })
    await writeFile(soundPath, renderSoundBed({
      duration: total,
      palette: project.palette,
      partIndex: project.parts.indexOf(part),
      cues,
      resolve: nextPart === undefined,
    }))
    await onProgress(10, 'Scoring the part')

    const clips: string[] = []
    for (let index = 0; index < timeline.length; index += 1) {
      const { scene } = timeline[index]!
      const still = join(work, `still-${String(index).padStart(2, '0')}.png`)
      const clip = join(work, `clip-${String(index).padStart(2, '0')}.mp4`)
      await renderStill(scene, project, still)
      const incoming = index === 0 ? 'none' : scene.transition === 'flash' ? 'white' : scene.transition === 'fade' ? 'black' : 'none'
      const next = timeline[index + 1]
      const fadeOut = next !== undefined && next.scene.transition === 'fade'
      await renderClip(scene, project, still, clip, incoming, fadeOut, signal)
      clips.push(clip)
      const progress = 12 + Math.round(((index + 1) / (timeline.length + 1)) * 62)
      await onProgress(progress, `Directing scene ${index + 1} of ${timeline.length}`)
      if (signal?.aborted === true) throw new Error('render cancelled')
    }

    // End card still + clip.
    const endScene = endCardScene(project)
    const endStill = join(work, 'still-end.png')
    const endClip = join(work, 'clip-end.mp4')
    await renderStill(endScene, project, endStill)
    await renderClip(endScene, project, endStill, endClip, 'black', false, signal)
    clips.push(endClip)
    await onProgress(78, 'Assembling the cut')

    const list = join(work, 'clips.txt')
    await writeFile(list, clips.map(file => `file '${resolve(file).replace(/'/g, "'\\''")}'`).join('\n') + '\n', 'utf8')
    const cut = join(work, 'cut.mp4')
    await ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', cut], { signal })
    const hasVoice = await writeVoiceTrack(timeline, narration, voicePath, total, signal)
    if (hasVoice) await onProgress(82, 'Mixing narration')

    await onProgress(84, 'Burning captions')
    const assFilter = `ass=filename=${filterPath(assPath)}:fontsdir=${filterPath(fonts)}`
    const audioFilter = hasVoice
      ? '[2:a]volume=1.0,asplit=2[voice][sc];[1:a][sc]sidechaincompress=threshold=0.025:ratio=6:attack=20:release=420:makeup=1[ducked];[ducked][voice]amix=inputs=2:normalize=0:duration=longest,alimiter=limit=0.95,loudnorm=I=-16:TP=-1.5:LRA=11[a]'
      : '[1:a]alimiter=limit=0.92,loudnorm=I=-16:TP=-1.5:LRA=11[a]'
    const inputs = hasVoice ? ['-i', cut, '-i', soundPath, '-i', voicePath] : ['-i', cut, '-i', soundPath]
    await ffmpeg([
      ...inputs,
      '-filter_complex', `[0:v]${assFilter},vignette=PI/5,format=yuv420p[v];${audioFilter}`,
      '-map', '[v]',
      '-map', '[a]',
      '-t', total.toFixed(3),
      '-r', String(FPS),
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '21',
      '-maxrate', '10M',
      '-bufsize', '20M',
      '-profile:v', 'high',
      '-level', '4.2',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-movflags', '+faststart',
      '-metadata', `title=${part.title} — ${project.title}`,
      videoPath,
    ], { signal })

    await onProgress(95, 'Making the poster')
    await ffmpeg([
      '-ss', String(Math.min(1.6, Math.max(0.3, total / 3))),
      '-i', videoPath,
      '-frames:v', '1',
      '-vf', 'scale=720:1280:flags=lanczos',
      '-q:v', '3',
      posterPath,
    ], { signal })

    const stat = await import('node:fs/promises').then(fs => fs.stat(videoPath))
    const record: RenderRecord = {
      id: `${part.id}-${Date.now()}`,
      partId: part.id,
      status: 'ready',
      createdAt: new Date().toISOString(),
      duration: Math.round(total * 10) / 10,
      width: WIDTH,
      height: HEIGHT,
      fps: FPS,
      file: `${base}.mp4`,
      poster: `${base}.poster.jpg`,
      bytes: stat.size,
      voice: narration.voice,
    }
    await onProgress(100, 'Ready')
    return {
      record,
      sceneDurations: Object.fromEntries(narratedScenes.map(scene => [scene.id, scene.duration])),
      videoPath,
      posterPath,
      assPath,
      srtPath,
    }
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => undefined)
  }
}

