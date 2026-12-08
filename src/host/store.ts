/** Durable StoryReel project store: one JSON project per directory, plus derived files. */
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  CAMERAS, DEFAULT_VOICE, PALETTES, SCENE_FX, SCENE_SETS, SFX, TRANSITIONS, VOICE_PROVIDERS,
  type CameraMove, type PaletteName, type Part, type PartSpec, type PartView,
  type Project, type ProjectDetail, type ProjectSpec, type ProjectSummary, type Protagonist,
  type Scene, type SceneFx, type SceneSet, type SceneSpec, type SfxName, type Transition,
  type VoiceSettings,
} from '../shared/types.ts'

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/
const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/
const MAX_SCENES = 24
const MAX_CAPTION = 180
const MAX_PARTS = 12
const MAX_SCENE_SECONDS = 15
const MAX_PART_SECONDS = 180

/** A user-correctable validation problem in authored script data. */
export class StoryValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StoryValidationError'
  }
}

/** Turn a title into a stable URL/directory slug. */
export function slugify(input: string, fallback = 'story'): string {
  const slug = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return ID_PATTERN.test(slug) ? slug : fallback
}

function assertHex(value: string, field: string): string {
  if (!HEX_PATTERN.test(value)) throw new StoryValidationError(`${field} must be a #RRGGBB colour, received "${value}"`)
  return value.toUpperCase()
}

function cleanText(value: string, field: string, max = 240): string {
  const text = value.replace(/\s+/g, ' ').trim()
  if (text === '') throw new StoryValidationError(`${field} must not be empty`)
  if (text.length > max) throw new StoryValidationError(`${field} must be at most ${max} characters`)
  return text
}

/** Normalize the character every scene is built around. */
export function normalizeProtagonist(input: Protagonist): Protagonist {
  if (typeof input !== 'object' || input === null) throw new StoryValidationError('protagonist must be an object')
  const age = input.age === undefined ? undefined : Math.round(Number(input.age))
  if (age !== undefined && (!Number.isFinite(age) || age < 4 || age > 120)) {
    throw new StoryValidationError('protagonist.age must be between 4 and 120')
  }
  return {
    name: cleanText(input.name, 'protagonist.name', 80),
    ...age === undefined ? {} : { age },
    want: cleanText(input.want, 'protagonist.want', 220),
    fear: cleanText(input.fear, 'protagonist.fear', 220),
    ...input.detail === undefined ? {} : { detail: cleanText(input.detail, 'protagonist.detail', 120) },
  }
}

/** Normalize voice settings, applying the intimate studio defaults. */
export function normalizeVoice(input: Partial<VoiceSettings> | undefined): VoiceSettings {
  const provider = enumValue(input?.provider, VOICE_PROVIDERS, 'voice.provider', DEFAULT_VOICE.provider)
  const rate = input?.rate === undefined ? DEFAULT_VOICE.rate : Number(input.rate)
  if (!Number.isFinite(rate) || rate < 0.7 || rate > 1.2) {
    throw new StoryValidationError('voice.rate must be between 0.7 and 1.2')
  }
  return {
    provider,
    name: cleanText(input?.name ?? DEFAULT_VOICE.name, 'voice.name', 80),
    rate: Math.round(rate * 100) / 100,
  }
}

function enumValue<T extends string>(value: string | undefined, allowed: readonly T[], field: string, fallback: T): T {
  if (value === undefined) return fallback
  if (!(allowed as readonly string[]).includes(value)) {
    throw new StoryValidationError(`${field} must be one of: ${allowed.join(', ')} (received "${value}")`)
  }
  return value as T
}

function uniqueId(base: string, used: Set<string>, fallback: string): string {
  const seed = ID_PATTERN.test(base) ? base : fallback
  let id = seed
  let n = 2
  while (used.has(id)) {
    id = `${seed}-${n}`
    n += 1
  }
  used.add(id)
  return id
}

/** Estimated screen time for one caption card, from its word count. */
function captionSeconds(caption: string): number {
  const words = caption.trim().split(/\s+/).filter(Boolean).length
  return Math.min(6, Math.max(1.8, 1.1 + words * 0.38))
}

/** Normalize one authored scene into the persisted shape. */
export function normalizeScene(input: SceneSpec, index: number, palette: PaletteName, used: Set<string>): Scene {
  if (typeof input !== 'object' || input === null) throw new StoryValidationError(`scenes[${index}] must be an object`)
  const set = enumValue<SceneSet>(input.set, SCENE_SETS, `scenes[${index}].set`, 'abstract')
  if (input.set === undefined) throw new StoryValidationError(`scenes[${index}].set is required`)
  const scenePalette = enumValue<PaletteName>(input.palette, PALETTES, `scenes[${index}].palette`, palette)
  const camera = enumValue<CameraMove>(input.camera, CAMERAS, `scenes[${index}].camera`, 'push-in')
  for (const fx of input.fx ?? []) {
    if (!(SCENE_FX as readonly string[]).includes(fx)) {
      throw new StoryValidationError(`scenes[${index}].fx contains unknown effect "${fx}" (allowed: ${SCENE_FX.join(', ')})`)
    }
  }
  for (const cue of input.sfx ?? []) {
    if (!(SFX as readonly string[]).includes(cue)) {
      throw new StoryValidationError(`scenes[${index}].sfx contains unknown cue "${cue}" (allowed: ${SFX.join(', ')})`)
    }
  }
  const captions = (input.captions ?? []).map((caption, i) => cleanText(caption, `scenes[${index}].captions[${i}]`, MAX_CAPTION))
  const narration = input.narration === undefined ? undefined : cleanText(input.narration, `scenes[${index}].narration`, 500)
  const title = input.title === undefined ? undefined : {
    ...input.title.eyebrow === undefined ? {} : { eyebrow: cleanText(input.title.eyebrow, `scenes[${index}].title.eyebrow`, 40) },
    text: cleanText(input.title.text, `scenes[${index}].title.text`, 80),
    ...input.title.subtitle === undefined ? {} : { subtitle: cleanText(input.title.subtitle, `scenes[${index}].title.subtitle`, 120) },
  }
  if (captions.length === 0 && title === undefined) {
    throw new StoryValidationError(`scenes[${index}] needs captions or a title card`)
  }
  const derived = title !== undefined ? 3.4 : captions.reduce((total, caption) => total + captionSeconds(caption), 0)
  const duration = Math.min(MAX_SCENE_SECONDS, Math.max(1.6, input.duration ?? derived))
  const id = uniqueId(
    slugify(input.id ?? title?.text ?? captions[0] ?? `scene-${index + 1}`, `scene-${index + 1}`),
    used,
    `scene-${index + 1}`,
  )
  return {
    id,
    duration: Math.round(duration * 10) / 10,
    set,
    ...input.variant === undefined ? {} : { variant: cleanText(input.variant, `scenes[${index}].variant`, 40) },
    ...input.props === undefined ? {} : {
      props: input.props.map((prop, i) => cleanText(prop, `scenes[${index}].props[${i}]`, 40).toLowerCase()),
    },
    palette: scenePalette,
    camera,
    fx: [...new Set(input.fx ?? [])],
    captions,
    ...narration === undefined ? {} : { narration },
    ...title === undefined ? {} : { title },
    sfx: [...new Set(input.sfx ?? [])],
    transition: enumValue<Transition>(input.transition, TRANSITIONS, `scenes[${index}].transition`, index === 0 ? 'fade' : 'cut'),
  }
}

/** Normalize one authored part, including its scene ids. */
export function normalizePart(input: PartSpec, index: number, palette: PaletteName, used: Set<string>): Part {
  const title = cleanText(input.title, `parts[${index}].title`, 100)
  if (!Array.isArray(input.scenes) || input.scenes.length === 0) {
    throw new StoryValidationError(`part "${title}" needs at least one scene`)
  }
  if (input.scenes.length > MAX_SCENES) {
    throw new StoryValidationError(`part "${title}" has ${input.scenes.length} scenes; the limit is ${MAX_SCENES}`)
  }
  const sceneIds = new Set<string>()
  const scenes = input.scenes.map((scene, sceneIndex) => normalizeScene(scene, sceneIndex, palette, sceneIds))
  const total = scenes.reduce((sum, scene) => sum + scene.duration, 0)
  if (total > MAX_PART_SECONDS) {
    throw new StoryValidationError(`part "${title}" runs ${total.toFixed(1)}s; keep one part under ${MAX_PART_SECONDS}s`)
  }
  return {
    id: uniqueId(slugify(input.id ?? title, `part-${index + 1}`), used, `part-${index + 1}`),
    title,
    ...input.hook === undefined ? {} : { hook: cleanText(input.hook, `parts[${index}].hook`, 140) },
    scenes,
    status: 'draft',
    duration: Math.round(total * 10) / 10,
  }
}

/** Derive a short series premise id that stays stable for the project. */
async function uniqueProjectId(root: string, title: string): Promise<string> {
  const base = slugify(title)
  let id = base
  let n = 2
  while (existsSync(join(root, id))) {
    id = `${base}-${n}`
    n += 1
  }
  return id
}

/** Project store rooted at one directory; all ids are validated before touching the disk. */
export class StoryStore {
  constructor(readonly root: string) {}

  /** Create a new project from a title, premise, and part outline. */
  async create(spec: ProjectSpec): Promise<ProjectDetail> {
    const title = cleanText(spec.title, 'title', 100)
    const premise = cleanText(spec.premise, 'premise', 400)
    const protagonist = normalizeProtagonist(spec.protagonist)
    const voice = normalizeVoice(spec.voice)
    if (!Array.isArray(spec.parts) || spec.parts.length === 0) {
      throw new StoryValidationError('parts must contain at least one planned part')
    }
    if (spec.parts.length > MAX_PARTS) throw new StoryValidationError(`parts is limited to ${MAX_PARTS} entries`)
    const palette = enumValue<PaletteName>(spec.palette, PALETTES, 'palette', 'midnight')
    const accent = assertHex(spec.accent ?? '#FFB347', 'accent')
    const handle = cleanText(spec.handle ?? '@storyreel', 'handle', 40)
    await mkdir(this.root, { recursive: true })
    const id = await uniqueProjectId(this.root, title)
    const now = new Date().toISOString()
    const used = new Set<string>()
    const project: Project = {
      version: 1,
      id,
      title,
      premise,
      protagonist,
      voice,
      palette,
      accent,
      handle,
      createdAt: now,
      updatedAt: now,
      width: 1080,
      height: 1920,
      fps: 30,
      parts: spec.parts.map((part, index) => ({
        id: uniqueId(slugify(part.id ?? part.title, `part-${index + 1}`), used, `part-${index + 1}`),
        title: cleanText(part.title, `parts[${index}].title`, 100),
        ...part.hook === undefined ? {} : { hook: cleanText(part.hook, `parts[${index}].hook`, 140) },
        scenes: [],
        status: 'draft',
        duration: 0,
      })),
    }
    await this.save(project)
    return this.detail(project)
  }

  /** Replace one part's script, preserving every other part. */
  async writePart(projectId: string, partRef: string, spec: PartSpec): Promise<{ project: ProjectDetail; part: Part }> {
    const project = await this.get(projectId)
    const index = findPartIndex(project, partRef)
    if (index === -1) {
      throw new StoryValidationError(
        `part "${partRef}" does not exist. Available parts: ${project.parts.map((part, i) => `${i + 1}. ${part.title} (${part.id})`).join('; ')}`,
      )
    }
    const used = new Set(project.parts.filter((_, i) => i !== index).map(part => part.id))
    const part = normalizePart(spec, index, project.palette, used)
    project.parts[index] = part
    await this.save(project)
    return { project: this.detail(project), part }
  }

  /** Load a project by id. */
  async get(projectId: string): Promise<Project> {
    assertProjectId(projectId)
    const file = join(this.root, projectId, 'project.json')
    let raw: string
    try {
      raw = await readFile(file, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new StoryValidationError(`project "${projectId}" does not exist`)
      throw error
    }
    const project = JSON.parse(raw) as Project
    // Libraries written before protagonists/voice existed remain readable; new
    // writes always carry the fields.
    project.protagonist ??= { name: 'The protagonist', want: 'To get through the night.', fear: 'Losing what matters.' }
    project.voice ??= { ...DEFAULT_VOICE }
    project.parts = project.parts.map(part => ({
      ...part,
      scenes: part.scenes.map(scene => scene.narration === undefined ? scene : { ...scene, narration: scene.narration }),
    }))
    return project
  }

  /** Persist one project and rewrite its human-readable script. */
  async save(project: Project): Promise<void> {
    assertProjectId(project.id)
    project.updatedAt = new Date().toISOString()
    const dir = join(this.root, project.id)
    await mkdir(dir, { recursive: true })
    await writeAtomic(join(dir, 'project.json'), `${JSON.stringify(project, null, 2)}\n`)
    await writeFile(join(dir, 'script.md'), renderScript(project), 'utf8')
  }

  /** Set render status on a part. */
  async setPartStatus(
    projectId: string,
    partId: string,
    status: Part['status'],
    update: { error?: string; progress?: number; stage?: string; render?: Part['render'] } = {},
  ): Promise<Project> {
    const project = await this.get(projectId)
    const part = project.parts.find(candidate => candidate.id === partId)
    if (part === undefined) throw new StoryValidationError(`part "${partId}" does not exist`)
    part.status = status
    if (update.error === undefined) delete part.error
    else part.error = update.error
    if (update.progress === undefined) delete part.progress
    else part.progress = Math.max(0, Math.min(100, Math.round(update.progress)))
    if (update.stage === undefined) delete part.stage
    else part.stage = update.stage
    if (update.render !== undefined) part.render = update.render
    await this.save(project)
    return project
  }

  /** List every readable project, newest first. */
  async list(): Promise<ProjectSummary[]> {
    let names: string[]
    try {
      names = await readdir(this.root)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
    const rows: ProjectSummary[] = []
    for (const name of names) {
      if (!ID_PATTERN.test(name)) continue
      try {
        const project = await this.get(name)
        const ready = project.parts.filter(part => part.render !== undefined)
        rows.push({
          id: project.id,
          title: project.title,
          premise: project.premise,
          protagonistName: project.protagonist.name,
          ...project.protagonist.age === undefined ? {} : { protagonistAge: project.protagonist.age },
          voice: project.voice,
          palette: project.palette,
          accent: project.accent,
          partCount: project.parts.length,
          readyCount: ready.length,
          totalSeconds: Math.round(project.parts.reduce((sum, part) => sum + part.duration, 0)),
          updatedAt: project.updatedAt,
          ...ready[0]?.render === undefined ? {} : { posterUrl: `/storyreel-api/media/${project.id}/${ready[0].render.poster}?v=${encodeURIComponent(ready[0].render.id)}` },
        })
      } catch {
        // A malformed or half-written project never hides its healthy siblings.
      }
    }
    return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  /** Reset renders a previous process left in flight; called once at activation. */
  async recoverInterrupted(): Promise<number> {
    const summaries = await this.list()
    let recovered = 0
    for (const summary of summaries) {
      const project = await this.get(summary.id)
      let changed = false
      for (const part of project.parts) {
        if (part.status !== 'rendering') continue
        part.status = 'draft'
        part.error = 'Render interrupted by a restart. Render the part again.'
        delete part.progress
        delete part.stage
        changed = true
        recovered += 1
      }
      if (changed) await this.save(project)
    }
    return recovered
  }

  /** Public project detail with browser-facing URLs. */
  async detailById(projectId: string): Promise<ProjectDetail> {
    return this.detail(await this.get(projectId))
  }

  /** Decorate a project for the API and studio. */
  detail(project: Project): ProjectDetail {
    return { ...project, partViews: project.parts.map(part => partView(project.id, part)) }
  }

  /** Absolute project directory. */
  dirOf(projectId: string): string {
    assertProjectId(projectId)
    return join(this.root, projectId)
  }
}

function findPartIndex(project: Project, ref: string): number {
  const trimmed = ref.trim()
  const direct = project.parts.findIndex(part => part.id === trimmed || part.title === trimmed)
  if (direct !== -1) return direct
  const numeric = Number(trimmed)
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= project.parts.length) return numeric - 1
  return -1
}

function assertProjectId(id: string): void {
  if (!ID_PATTERN.test(id)) throw new StoryValidationError(`invalid project id "${id}"`)
}

async function writeAtomic(file: string, content: string): Promise<void> {
  const temporary = `${file}.tmp-${process.pid}-${randomUUID()}`
  await writeFile(temporary, content, 'utf8')
  await rename(temporary, file)
}

/** Browser-facing part projection; URLs are stable for the latest completed render. */
export function partView(projectId: string, part: Part): PartView {
  return {
    id: part.id,
    title: part.title,
    ...part.hook === undefined ? {} : { hook: part.hook },
    status: part.status,
    duration: part.duration,
    scenes: part.scenes.map(scene => ({
      id: scene.id,
      duration: scene.duration,
      set: scene.set,
      captions: scene.captions,
      ...scene.narration === undefined ? {} : { narration: scene.narration },
      ...scene.title === undefined ? {} : { title: scene.title },
    })),
    ...part.render?.voice === undefined ? {} : { voice: part.render.voice },
    ...part.render === undefined ? {} : {
      videoUrl: `/storyreel-api/media/${projectId}/${part.render.file}?v=${encodeURIComponent(part.render.id)}`,
      posterUrl: `/storyreel-api/media/${projectId}/${part.render.poster}?v=${encodeURIComponent(part.render.id)}`,
      bytes: part.render.bytes,
    },
    ...part.error === undefined ? {} : { error: part.error },
    ...part.progress === undefined ? {} : { progress: part.progress },
    ...part.stage === undefined ? {} : { stage: part.stage },
  }
}

/** A Markdown script keeps the project editable outside DSH. */
function renderScript(project: Project): string {
  const lines = [
    `# ${project.title}`,
    '',
    `> ${project.premise}`,
    '',
    `**Protagonist:** ${project.protagonist.name}${project.protagonist.age === undefined ? '' : `, ${project.protagonist.age}`} — wants ${project.protagonist.want}; fears ${project.protagonist.fear}.`,
    '',
    `- Voice: ${project.voice.provider} · ${project.voice.name} · ${project.voice.rate}x`,
    `- Palette: ${project.palette}`,
    `- Accent: ${project.accent}`,
    `- Format: ${project.width}x${project.height} @ ${project.fps}fps`,
    '',
  ]
  project.parts.forEach((part, index) => {
    lines.push(`## ${index + 1}. ${part.title}`, '')
    if (part.hook !== undefined) lines.push(`**${part.hook}**`, '')
    lines.push(`Status: ${part.status} · ${part.duration.toFixed(1)}s`, '')
    part.scenes.forEach((scene, sceneIndex) => {
      lines.push(`### ${sceneIndex + 1}. ${scene.set} — ${scene.duration.toFixed(1)}s`, '')
      if (scene.title !== undefined) {
        lines.push(`**${scene.title.eyebrow ?? ''} ${scene.title.text}**`.trim(), '')
        if (scene.title.subtitle !== undefined) lines.push(scene.title.subtitle, '')
      }
      if (scene.narration !== undefined) lines.push(`> ${scene.narration}`, '')
      for (const caption of scene.captions) lines.push(`- ${caption}`)
      lines.push('')
    })
  })
  return `${lines.join('\n').trimEnd()}\n`
}
