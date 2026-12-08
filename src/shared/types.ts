/**
 * Wire vocabulary shared by the StoryReel host tools, HTTP API, and browser
 * studio. Everything here is plain JSON data; no host implementation type
 * crosses into the browser bundle.
 */

/** A scene set is a complete 2D illustration generator, not a background image. */
export const SCENE_SETS = [
  'city',
  'street',
  'room',
  'rooftop',
  'candle',
  'corridor',
  'dawn',
  'abstract',
  'portrait',
] as const

export type SceneSet = (typeof SCENE_SETS)[number]

/** Palette presets keep every scene of a series in one colour world. */
export const PALETTES = ['midnight', 'noir', 'ember', 'cold', 'dawn', 'emergency'] as const
export type PaletteName = (typeof PALETTES)[number]

/** Camera moves are applied by ffmpeg after the still is rasterized. */
export const CAMERAS = ['push-in', 'pull-out', 'pan-left', 'pan-right', 'drift-up', 'static'] as const
export type CameraMove = (typeof CAMERAS)[number]

/** Post effects rendered into the clip. */
export const SCENE_FX = ['grain', 'flicker', 'rain', 'embers', 'fog'] as const
export type SceneFx = (typeof SCENE_FX)[number]

/** Synthesized sound design cues. */
export const SFX = [
  'blackout',
  'heartbeat',
  'flicker',
  'whoosh',
  'impact',
  'alarm',
  'riser',
  'click',
  'wind',
  'dawn',
] as const
export type SfxName = (typeof SFX)[number]

/** Transitions between adjacent scenes. */
export const TRANSITIONS = ['cut', 'fade', 'flash'] as const
export type Transition = (typeof TRANSITIONS)[number]

/** The person the audience follows. Stories are written around this character. */
export interface Protagonist {
  name: string
  age?: number
  /** What the protagonist wants before the story starts. */
  want: string
  /** What the protagonist is afraid of. */
  fear: string
  /** One consistent visual detail, e.g. "red scarf" or "yellow raincoat". */
  detail?: string
}

/** Text-to-speech provider selected for a project. */
export const VOICE_PROVIDERS = ['auto', 'edge', 'flite', 'none'] as const
export type VoiceProvider = (typeof VOICE_PROVIDERS)[number]

/** Persisted voice settings. */
export interface VoiceSettings {
  provider: VoiceProvider
  /** Edge neural voice name, or a flite voice (`slt`, `kal`, `awb`, `rms`). */
  name: string
  /** Speaking rate: 1 is normal, 0.92 is a little slower. */
  rate: number
}

/** The studio's default narrator: expressive, intimate, slightly slow. */
export const DEFAULT_VOICE: VoiceSettings = {
  provider: 'auto',
  name: 'en-US-AvaNeural',
  rate: 0.92,
}

/** What a render actually used for narration. */
export interface VoiceRender {
  provider: 'edge' | 'flite' | 'none'
  name?: string
  lines: number
  warning?: string
}

/** One authored scene inside a part. */
export interface SceneSpec {
  /** Stable slug; generated from the caption when omitted. */
  id?: string
  /** Seconds on screen. Derived from captions when omitted. */
  duration?: number
  /** Illustration set. */
  set: SceneSet
  /** A free-form variant the set understands: `normal`, `blackout`, `dawn`, `rain`… */
  variant?: string
  /** Semantic props placed by the set: `person`, `cat`, `candle`, `car`, `moon`, `stars`, … */
  props?: string[]
  /** Palette preset; the series palette is the default. */
  palette?: PaletteName
  /** Camera move. */
  camera?: CameraMove
  /** Post effects. */
  fx?: SceneFx[]
  /** Captions, one short line or two per card. Each gets a proportional slice of the scene. */
  captions?: string[]
  /** Spoken voiceover for this scene. Falls back to the captions when omitted. */
  narration?: string
  /** Optional full-frame title card; captions are hidden while a title is present. */
  title?: {
    eyebrow?: string
    text: string
    subtitle?: string
  }
  /** Sound cues fired at scene boundaries. */
  sfx?: SfxName[]
  /** Transition into this scene. */
  transition?: Transition
}

/** A part is one deliverable vertical video in the series. */
export interface PartSpec {
  id?: string
  title: string
  /** One-line promise shown in the studio and used for the part title card. */
  hook?: string
  scenes: SceneSpec[]
}

/** Project creation input. */
export interface ProjectSpec {
  title: string
  premise: string
  /** The character every scene and line is built around. */
  protagonist: Protagonist
  /** Voiceover settings. Defaults to auto/Edge Ava at 0.92x. */
  voice?: Partial<VoiceSettings>
  /** Series palette. */
  palette?: PaletteName
  /** Accent colour used by captions and highlights (`#RRGGBB`). */
  accent?: string
  /** Watermark handle, e.g. `@storyreel`. */
  handle?: string
  /** Planned parts. The first part may be authored immediately. */
  parts: Array<{ id?: string; title: string; hook?: string }>
}

/** Persisted, normalized scene. */
export interface Scene extends SceneSpec {
  id: string
  duration: number
  narration?: string
  set: SceneSet
  palette: PaletteName
  camera: CameraMove
  fx: SceneFx[]
  captions: string[]
  sfx: SfxName[]
  transition: Transition
}

/** Persisted, normalized part. */
export interface Part extends PartSpec {
  id: string
  scenes: Scene[]
  status: 'draft' | 'rendering' | 'ready' | 'error'
  duration: number
  render?: RenderRecord
  error?: string
  /** Percentage of the current render, 0-100. */
  progress?: number
  /** Human-readable render stage while status is `rendering`. */
  stage?: string
}

/** One completed render. */
export interface RenderRecord {
  id: string
  partId: string
  status: 'ready' | 'error'
  createdAt: string
  duration: number
  width: number
  height: number
  fps: number
  file: string
  poster: string
  bytes: number
  error?: string
  voice?: VoiceRender
}

/** Full persisted project. */
export interface Project {
  version: 1
  id: string
  title: string
  premise: string
  protagonist: Protagonist
  voice: VoiceSettings
  palette: PaletteName
  accent: string
  handle: string
  createdAt: string
  updatedAt: string
  width: number
  height: number
  fps: number
  parts: Part[]
}

/** Studio list row. */
export interface ProjectSummary {
  id: string
  title: string
  premise: string
  protagonistName: string
  protagonistAge?: number
  voice: VoiceSettings
  palette: PaletteName
  accent: string
  partCount: number
  readyCount: number
  totalSeconds: number
  updatedAt: string
  posterUrl?: string
}

/** Render endpoint result. */
export interface RenderResult {
  projectId: string
  projectTitle: string
  parts: Array<{
    partId: string
    title: string
    duration: number
    file: string
    url: string
    posterUrl: string
    bytes: number
    voice?: VoiceRender
  }>
  series: {
    partCount: number
    totalSeconds: number
  }
}

/** Public project detail returned by the HTTP API. */
export interface ProjectDetail extends Project {
  partViews: PartView[]
}

/** Browser view of a part. */
export interface PartView {
  id: string
  title: string
  hook?: string
  status: Part['status']
  duration: number
  scenes: Array<{
    id: string
    duration: number
    set: SceneSet
    captions: string[]
    narration?: string
    title?: SceneSpec['title']
  }>
  voice?: VoiceRender
  videoUrl?: string
  posterUrl?: string
  bytes?: number
  error?: string
  progress?: number
  stage?: string
}
