/** StoryReel host service: creation, script updates, listing, and rendering. */
import { join, resolve } from 'node:path'
import type { Part, Project, RenderResult, ProjectDetail, ProjectSummary, ProjectSpec, PartSpec } from '../shared/types.ts'
import { renderPart } from './render/render.ts'
import { StoryStore, StoryValidationError } from './store.ts'

export interface ServiceOptions {
  /** Absolute library root. */
  root: string
}

/** Resolve a part reference (`id`, exact title, or 1-based number). */
export function resolvePart(project: Project, ref: string): Part {
  const trimmed = ref.trim()
  const byId = project.parts.find(part => part.id === trimmed)
  if (byId !== undefined) return byId
  const byTitle = project.parts.find(part => part.title.toLowerCase() === trimmed.toLowerCase())
  if (byTitle !== undefined) return byTitle
  const index = Number(trimmed)
  const byIndex = Number.isInteger(index) ? project.parts[index - 1] : undefined
  if (byIndex !== undefined) return byIndex
  throw new StoryValidationError(
    `Part "${ref}" was not found. Parts: ${project.parts.map((part, i) => `${i + 1}. ${part.title} (${part.id})`).join('; ')}`,
  )
}

/** One shared service instance per plugin activation. */
export class StoryReelService {
  readonly store: StoryStore
  private readonly rendering = new Set<string>()

  constructor(readonly options: ServiceOptions) {
    this.store = new StoryStore(resolve(options.root))
  }

  /** Reset renders a previous process left in flight. */
  async recover(): Promise<number> {
    return this.store.recoverInterrupted()
  }

  /** Absolute library root. */
  get root(): string {
    return this.store.root
  }

  /** Create a project from a premise and part outline. */
  async create(spec: ProjectSpec): Promise<{ project: ProjectDetail; dir: string }> {
    const project = await this.store.create(spec)
    return { project, dir: this.store.dirOf(project.id) }
  }

  /** Replace a part's scenes and metadata. */
  async write(projectId: string, partRef: string, spec: PartSpec): Promise<{ project: ProjectDetail; part: Part }> {
    const result = await this.store.writePart(projectId, partRef, spec)
    return result
  }

  /** List all projects. */
  list(): Promise<ProjectSummary[]> {
    return this.store.list()
  }

  /** Load one project detail. */
  detail(projectId: string): Promise<ProjectDetail> {
    return this.store.detailById(projectId)
  }

  /** Resolve a media file inside a project and reject traversal. */
  mediaPath(projectId: string, file: string): string {
    if (!/^[A-Za-z0-9._-]+$/.test(file)) throw new StoryValidationError('invalid media file name')
    return join(this.store.dirOf(projectId), 'renders', file)
  }

  /** Render parts sequentially and return their public URLs. */
  async render(projectId: string, partRefs?: string[], signal?: AbortSignal): Promise<RenderResult & { projectDir: string }> {
    if (this.rendering.has(projectId)) {
      throw new StoryValidationError(`Project "${projectId}" is already rendering. Wait for the current render to finish.`)
    }
    this.rendering.add(projectId)
    try {
      const project = await this.store.get(projectId)
      const targets = partRefs === undefined || partRefs.length === 0
        ? project.parts.filter(part => part.scenes.length > 0)
        : partRefs.map(ref => resolvePart(project, ref))
      if (targets.length === 0) {
        throw new StoryValidationError('No part has scenes yet. Use story_video_write to author a part first.')
      }
      const withScenes = targets.filter(part => part.scenes.length === 0)
      if (withScenes.length > 0) {
        throw new StoryValidationError(`Parts without scenes cannot be rendered: ${withScenes.map(part => part.title).join(', ')}`)
      }
      const rendered: RenderResult['parts'] = []
      for (const part of targets) {
        if (signal?.aborted === true) throw new Error('render cancelled')
        const partIndex = project.parts.findIndex(candidate => candidate.id === part.id)
        await this.store.setPartStatus(projectId, part.id, 'rendering', { progress: 1, stage: 'Preparing' })
        try {
          const product = await renderPart({
            project,
            part,
            projectDir: this.store.dirOf(projectId),
            signal,
            onProgress: async (progress, stage) => {
              await this.store.setPartStatus(projectId, part.id, 'rendering', { progress, stage })
            },
          })
          await this.store.setPartStatus(projectId, part.id, 'ready', {
            progress: 100,
            stage: 'Ready',
            render: product.record,
          })
          const fresh = await this.store.get(projectId)
          const current = fresh.parts[partIndex] ?? part
          current.duration = product.record.duration
          current.status = 'ready'
          current.progress = 100
          current.stage = 'Ready'
          current.render = product.record
          for (const scene of current.scenes) {
            const duration = product.sceneDurations[scene.id]
            if (duration !== undefined) scene.duration = duration
          }
          delete current.error
          await this.store.save(fresh)
          rendered.push({
            partId: part.id,
            title: part.title,
            duration: product.record.duration,
            file: product.record.file,
            url: `/storyreel-api/media/${projectId}/${product.record.file}?v=${encodeURIComponent(product.record.id)}`,
            posterUrl: `/storyreel-api/media/${projectId}/${product.record.poster}?v=${encodeURIComponent(product.record.id)}`,
            bytes: product.record.bytes,
            ...product.record.voice === undefined ? {} : { voice: product.record.voice },
          })
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          await this.store.setPartStatus(projectId, part.id, 'error', { error: message, progress: 0, stage: 'Failed' })
          throw error
        }
      }
      const after = await this.store.get(projectId)
      return {
        projectId,
        projectTitle: after.title,
        projectDir: this.store.dirOf(projectId),
        parts: rendered,
        series: {
          partCount: after.parts.length,
          totalSeconds: Math.round(after.parts.reduce((sum, part) => sum + part.duration, 0)),
        },
      }
    } finally {
      this.rendering.delete(projectId)
    }
  }
}
