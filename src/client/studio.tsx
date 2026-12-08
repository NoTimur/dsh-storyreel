/** Full-screen StoryReel studio: project library, vertical player, storyboard. */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { PartView, ProjectDetail, ProjectSummary, VoiceRender } from '../shared/types.ts'
import { fetchProject, fetchProjects, startRender } from './api.ts'
import { ChevronIcon, CloseIcon, FilmIcon, FolderIcon, PlayIcon, RefreshIcon, SparkIcon } from './icons.tsx'
import { CSS } from './styles.ts'

let active: { root: Root; host: HTMLDivElement } | null = null

/** Open the studio from anywhere in the plugin; re-opening replaces the modal. */
export function openStudio(projectId?: string): void {
  ensureStyles()
  closeStudio()
  const host = document.createElement('div')
  host.className = 'sr-portal'
  document.body.appendChild(host)
  const root = createRoot(host)
  active = { root, host }
  root.render(<StudioApp initialProjectId={projectId} onClose={closeStudio} />)
}

/** Unmount the studio and release the body scroll lock. */
export function closeStudio(): void {
  if (active === null) return
  active.root.unmount()
  active.host.remove()
  active = null
  document.body.style.overflow = ''
}

function formatSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—'
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

function formatBytes(bytes: number | undefined): string {
  if (bytes === undefined || bytes <= 0) return ''
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function voiceLabel(voice: VoiceRender | undefined): string {
  if (voice === undefined) return 'No voice'
  if (voice.provider === 'none') return 'Score only'
  const name = (voice.name ?? voice.provider)
    .replace(/^en-[A-Z]+-/, '')
    .replace(/Neural$/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
  return `${voice.provider === 'edge' ? 'Neural' : 'Local'} · ${name}`
}

function statusLabel(part: PartView): string {
  if (part.status === 'rendering') return 'Rendering'
  if (part.status === 'error') return 'Failed'
  if (part.status === 'ready') return 'Ready'
  return part.scenes.length === 0 ? 'Empty' : 'Draft'
}

function StudioApp({ initialProjectId, onClose }: { initialProjectId?: string; onClose: () => void }) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null)
  const [root, setRoot] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(initialProjectId ?? null)
  const [detail, setDetail] = useState<ProjectDetail | null>(null)
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [forcePoll, setForcePoll] = useState(false)
  const watchRef = useRef<{ ids: Set<string>; startedAt: number } | null>(null)

  const loadProjects = useCallback(async () => {
    const data = await fetchProjects()
    setProjects(data.projects)
    setRoot(data.root)
    setSelectedId(current => {
      if (current !== null && data.projects.some(project => project.id === current)) return current
      return initialProjectId !== undefined && data.projects.some(project => project.id === initialProjectId)
        ? initialProjectId
        : data.projects[0]?.id ?? null
    })
  }, [initialProjectId])

  const loadDetail = useCallback(async (projectId: string) => {
    const data = await fetchProject(projectId)
    setDetail(data)
    setSelectedPartId(current => {
      if (current !== null && data.partViews.some(part => part.id === current)) return current
      return data.partViews.find(part => part.videoUrl !== undefined)?.id ?? data.partViews[0]?.id ?? null
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    loadProjects().catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause))
    })
    return () => { cancelled = true }
  }, [loadProjects])

  useEffect(() => {
    if (selectedId === null) {
      setDetail(null)
      return
    }
    let cancelled = false
    setDetail(current => current?.id === selectedId ? current : null)
    loadDetail(selectedId).catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause))
    })
    return () => { cancelled = true }
  }, [selectedId, loadDetail])

  const isRendering = detail?.parts.some(part => part.status === 'rendering') === true

  useEffect(() => {
    if ((!isRendering && !forcePoll) || selectedId === null) return
    let cancelled = false
    const tick = async (): Promise<void> => {
      try {
        const data = await fetchProject(selectedId)
        if (cancelled) return
        setDetail(data)
        const watch = watchRef.current
        if (watch !== null && Date.now() - watch.startedAt > 3000) {
          const target = data.partViews.filter(part => watch.ids.has(part.id))
          const settled = target.length > 0 && target.every(part => part.status === 'ready' || part.status === 'error')
          if (settled) {
            watchRef.current = null
            setForcePoll(false)
            void loadProjects().catch(() => undefined)
          }
          if (Date.now() - watch.startedAt > 180_000) {
            watchRef.current = null
            setForcePoll(false)
          }
        }
      } catch {
        // A transient poll failure keeps the watch alive; the next tick retries.
      }
    }
    const timer = window.setInterval(() => { void tick() }, 1500)
    void tick()
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [isRendering, forcePoll, selectedId, loadProjects])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const selectedProject = projects?.find(project => project.id === selectedId) ?? null
  const selectedPart = useMemo(
    () => detail?.partViews.find(part => part.id === selectedPartId) ?? detail?.partViews[0] ?? null,
    [detail, selectedPartId],
  )

  const refresh = async (): Promise<void> => {
    setRefreshing(true)
    setError(null)
    try {
      await loadProjects()
      if (selectedId !== null) await loadDetail(selectedId)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setRefreshing(false)
    }
  }

  const render = async (parts?: string[]): Promise<void> => {
    if (selectedId === null || busy) return
    setBusy(true)
    setError(null)
    try {
      await startRender(selectedId, parts)
      // Watch the requested parts until the host reports a terminal state. The
      // first poll can still see the pre-render snapshot, so the optimistic
      // state and the watch keep polling instead of trusting one response.
      const targets = new Set(parts ?? detail?.partViews.filter(part => part.scenes.length > 0).map(part => part.id) ?? [])
      watchRef.current = { ids: targets, startedAt: Date.now() }
      setForcePoll(true)
      setDetail(current => current === null ? current : {
        ...current,
        parts: current.parts.map(part => targets.has(part.id)
          ? { ...part, status: 'rendering' as const, progress: 1, stage: 'Starting' }
          : part),
        partViews: current.partViews.map(part => targets.has(part.id)
          ? { ...part, status: 'rendering' as const, progress: 1, stage: 'Starting' }
          : part),
      })
      await loadProjects()
    } catch (cause) {
      watchRef.current = null
      setForcePoll(false)
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sr-root" role="dialog" aria-modal="true" aria-label="StoryReel studio"
      onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="sr-shell" onMouseDown={event => event.stopPropagation()}>
        <header className="sr-top">
          <div className="sr-brand">
            <span className="sr-brand-mark"><FilmIcon size={18} /></span>
            <div>
              <div className="sr-brand-name">StoryReel</div>
              <div className="sr-brand-sub">Vertical story studio · 9:16</div>
            </div>
          </div>
          <div className="sr-top-spacer" />
          {selectedProject !== null ? (
            <button type="button" className="sr-button" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshIcon size={13} /> Refresh
            </button>
          ) : null}
          <button type="button" className="sr-icon-button" onClick={onClose} aria-label="Close StoryReel"><CloseIcon size={16} /></button>
        </header>

        {error !== null ? <div className="sr-error" role="alert">{error}</div> : null}

        <div className="sr-body">
          <aside className="sr-side">
            <div className="sr-section">Series</div>
            {projects === null ? (
              <div className="sr-loading" style={{ minHeight: 180 }}><span className="sr-spinner" /><span>Loading library…</span></div>
            ) : projects.length === 0 ? (
              <div className="sr-empty">
                No stories yet.<br />
                Ask the agent: “Create a 3-part StoryReel about what happens when the whole city goes dark.”
              </div>
            ) : projects.map(project => (
              <button key={project.id} type="button" className="sr-project" data-active={project.id === selectedId}
                onClick={() => { setSelectedId(project.id); setError(null) }}>
                <span className="sr-project-poster">
                  {project.posterUrl === undefined ? <FilmIcon size={20} /> : <img src={project.posterUrl} alt="" loading="lazy" />}
                </span>
                <span className="sr-project-copy">
                  <span className="sr-project-title">{project.title}</span>
                  <span className="sr-project-meta">
                    {project.protagonistName}{project.protagonistAge === undefined ? '' : `, ${project.protagonistAge}`}
                    <span className="sr-dot" />
                    {project.partCount} {project.partCount === 1 ? 'part' : 'parts'}
                    <span className="sr-dot ready" />
                    {project.readyCount} ready
                  </span>
                </span>
              </button>
            ))}
            {root !== '' ? <div className="sr-file" title={root}><FolderIcon size={10} style={{ verticalAlign: '-1px', marginRight: 4 }} />Library · {root.split(/[\\/]/).pop() ?? 'storyreel'}</div> : null}
          </aside>

          <main className="sr-stage">
            {selectedProject === null ? (
              <div className="sr-empty" style={{ maxWidth: 360 }}>
                <SparkIcon size={22} style={{ color: '#ffb347', marginBottom: 8 }} /><br />
                Create your first vertical story with the agent, then watch every part here.
              </div>
            ) : (
              <>
                <div className="sr-stage-head">
                  <div>
                    <div className="sr-stage-title">{selectedProject.title}</div>
                    <div className="sr-stage-sub">{selectedProject.premise}</div>
                    <div className="sr-meta-row" style={{ marginTop: 9 }}>
                      <span className="sr-chip">Protagonist · {selectedProject.protagonistName}{selectedProject.protagonistAge === undefined ? '' : `, ${selectedProject.protagonistAge}`}</span>
                      <span className="sr-chip">Voice · {selectedProject.voice.provider === 'none' ? 'off' : selectedProject.voice.provider}</span>
                    </div>
                  </div>
                  <div className="sr-stage-actions">
                    <button type="button" className="sr-button primary" disabled={busy || isRendering || detail === null}
                      onClick={() => void render()}>
                      <PlayIcon size={12} /> {isRendering ? 'Rendering…' : 'Render all'}
                    </button>
                  </div>
                </div>

                <div className="sr-phone-wrap">
                  <div className="sr-phone">
                    {selectedPart?.videoUrl !== undefined ? (
                      <>
                        <video key={`${selectedPart.id}:${selectedPart.videoUrl}`} src={selectedPart.videoUrl}
                          poster={selectedPart.posterUrl} controls playsInline preload="metadata" />
                        <span className="sr-phone-badge">{statusLabel(selectedPart)} · {formatSeconds(selectedPart.duration)}</span>
                      </>
                    ) : (
                      <div className="sr-phone-empty" style={{ '--sr-accent': selectedProject.accent } as CSSProperties}>
                        {selectedPart?.status === 'rendering' ? <span className="sr-spinner" /> : <span className="sr-phone-empty-mark"><FilmIcon size={24} /></span>}
                        <span className="sr-phone-empty-title">
                          {selectedPart?.status === 'rendering' ? selectedPart.stage ?? 'Rendering' : selectedPart?.scenes.length === 0 ? 'Empty part' : 'Not rendered yet'}
                        </span>
                        <span className="sr-phone-empty-sub">
                          {selectedPart?.status === 'rendering'
                            ? `${selectedPart.progress ?? 0}% — the vertical cut is being prepared.`
                            : selectedPart?.scenes.length === 0
                              ? 'Ask the agent to write this part, or write the next one.'
                              : 'Render this part to watch the vertical cut with captions, score, and sound design.'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="sr-tabs" role="tablist" aria-label="Parts">
                  {detail?.partViews.map((part, index) => (
                    <button key={part.id} type="button" role="tab" aria-selected={part.id === selectedPart?.id}
                      className="sr-tab" data-active={part.id === selectedPart?.id}
                      onClick={() => setSelectedPartId(part.id)}>
                      <span className="sr-tab-dot" /> Part {index + 1}
                    </button>
                  ))}
                </div>
              </>
            )}
          </main>

          <aside className="sr-side right">
            {selectedPart !== null ? (
              <>
                <div className="sr-part-card">
                  <div className="sr-part-card-head">
                    <div>
                      <div className="sr-part-card-title">{selectedPart.title}</div>
                      {selectedPart.hook !== undefined ? <div className="sr-part-card-hook">{selectedPart.hook}</div> : null}
                    </div>
                    <span className={`sr-status ${selectedPart.status}`}>{statusLabel(selectedPart)}</span>
                  </div>
                  <div className="sr-meta-row" style={{ marginTop: 9 }}>
                    <span className="sr-chip">{selectedPart.scenes.length} scenes</span>
                    <span className="sr-chip">{formatSeconds(selectedPart.duration)}</span>
                    {selectedPart.bytes !== undefined ? <span className="sr-chip">{formatBytes(selectedPart.bytes)}</span> : null}
                    {selectedPart.voice !== undefined ? <span className="sr-chip">{voiceLabel(selectedPart.voice)}</span> : null}
                  </div>
                  {selectedPart.status === 'rendering' ? (
                    <>
                      <div className="sr-progress"><span style={{ width: `${selectedPart.progress ?? 2}%` }} /></div>
                      <div className="sr-part-hint">{selectedPart.stage ?? 'Rendering'} — {selectedPart.progress ?? 0}%</div>
                    </>
                  ) : null}
                  {selectedPart.error !== undefined ? <div className="sr-part-hint" style={{ color: '#ff9b8d' }}>{selectedPart.error}</div> : null}
                  {selectedPart.voice?.warning !== undefined ? <div className="sr-part-hint" style={{ color: '#e8c07a' }}>{selectedPart.voice.warning}</div> : null}
                  <button type="button" className="sr-button primary" style={{ width: '100%', justifyContent: 'center', marginTop: 11 }}
                    disabled={busy || isRendering || selectedPart.scenes.length === 0}
                    onClick={() => void render([selectedPart.id])}>
                    <PlayIcon size={12} /> {selectedPart.videoUrl === undefined ? 'Render this part' : 'Re-render part'}
                  </button>
                  {selectedPart.videoUrl !== undefined ? (
                    <div className="sr-file">
                      <a href={selectedPart.videoUrl} download style={{ color: '#c6c9d1' }}>Download MP4</a>
                      {selectedPart.posterUrl !== undefined ? <> · <a href={selectedPart.posterUrl} download style={{ color: '#c6c9d1' }}>Poster</a></> : null}
                    </div>
                  ) : null}
                </div>

                <div className="sr-panel-title">Storyboard</div>
                <div className="sr-scenes">
                  {selectedPart.scenes.length === 0 ? (
                    <div className="sr-empty">No scenes yet. Ask the agent to write this part.</div>
                  ) : selectedPart.scenes.map((scene, index) => (
                    <div key={scene.id} className="sr-scene">
                      <span className="sr-scene-index">{String(index + 1).padStart(2, '0')}</span>
                      <div className="sr-scene-copy">
                        <div className="sr-scene-set">{scene.set} · {scene.duration.toFixed(1)}s</div>
                        <div className="sr-scene-caption">
                          {scene.title?.text ?? scene.captions.join(' ')}
                        </div>
                        {scene.narration !== undefined ? <div className="sr-scene-voice">“{scene.narration}”</div> : null}
                      </div>
                    </div>
                  ))}
                </div>

                {selectedProject !== null ? (
                  <div className="sr-file" style={{ marginTop: 14 }}>
                    <ChevronIcon size={10} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                    Every render writes MP4, ASS, SRT, and a poster into the project's renders folder.
                  </div>
                ) : null}
              </>
            ) : (
              <div className="sr-empty">Select a part to see its storyboard.</div>
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}

/** Ensure the injected stylesheet exists before a modal or card uses it. */
export function ensureStyles(): void {
  if (document.querySelector('style[data-plugin-css="storyreel"]') !== null) return
  const style = document.createElement('style')
  style.dataset.pluginCss = 'storyreel'
  style.textContent = CSS
  document.head.appendChild(style)
}
