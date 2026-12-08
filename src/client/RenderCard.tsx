/** Inline chat card for a completed StoryReel render. */
import { useState } from 'react'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import type { VoiceRender } from '../shared/types.ts'
import { DownloadIcon, FilmIcon, PlayIcon } from './icons.tsx'
import { openStudio } from './studio.tsx'

interface RenderPayload {
  projectId: string
  projectTitle: string
  parts: Array<{
    partId: string
    title: string
    duration: number
    url: string
    posterUrl: string
    bytes: number
    voice?: VoiceRender
    videoPath?: string
  }>
  projectDir?: string
  note?: string
}

function resultPayload(block: Extract<ToolCallViewProps, { phase: 'result' }>['block']): RenderPayload | null {
  if (block.isError) return null
  const content = block.content as Array<{ type: string; text?: string }>
  const text = content.find(item => item.type === 'text' && typeof item.text === 'string')
  if (text === undefined || text.text === undefined) return null
  try {
    const value: unknown = JSON.parse(text.text)
    if (typeof value !== 'object' || value === null) return null
    const record = value as Record<string, unknown>
    if (typeof record.projectId !== 'string' || typeof record.projectTitle !== 'string' || !Array.isArray(record.parts)) return null
    const parts = record.parts.filter((part): part is RenderPayload['parts'][number] => {
      if (typeof part !== 'object' || part === null) return false
      const row = part as Record<string, unknown>
      return typeof row.partId === 'string' && typeof row.title === 'string' && typeof row.url === 'string'
        && typeof row.posterUrl === 'string' && typeof row.duration === 'number' && typeof row.bytes === 'number'
    })
    if (parts.length === 0) return null
    return {
      projectId: record.projectId,
      projectTitle: record.projectTitle,
      parts,
      ...typeof record.projectDir === 'string' ? { projectDir: record.projectDir } : {},
      ...typeof record.note === 'string' ? { note: record.note } : {},
    }
  } catch {
    return null
  }
}

function duration(seconds: number): string {
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

function size(bytes: number): string {
  return bytes > 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}

/** Compact pending row before the canonical result exists. */
function Pending({ stage }: { stage: string }) {
  return (
    <div className="sr-toolcard">
      <div className="sr-toolcard-head">
        <span className="sr-toolcard-mark"><FilmIcon size={13} /></span>
        <div>
          <div className="sr-toolcard-title">StoryReel</div>
          <div className="sr-toolcard-sub">{stage}</div>
        </div>
        <span className="sr-spinner" style={{ width: 14, height: 14, marginLeft: 'auto' }} />
      </div>
    </div>
  )
}

/** Render one completed part with a vertical preview and a studio handoff. */
export function RenderCard(props: ToolCallViewProps) {
  if (props.phase === 'preparing') return <Pending stage="Preparing the render…" />
  if (props.phase === 'start') return <Pending stage="Directing scenes, captions, and score…" />

  const payload = resultPayload(props.block)
  if (payload === null) {
    const content = props.block.content as Array<{ type: string; text?: string }>
    const text = content.find(item => item.type === 'text' && typeof item.text === 'string')
    const message = props.block.error?.code ?? (text?.text?.split('\n')[0] ?? 'The render did not finish.')
    return (
      <div className="sr-toolcard" style={{ borderColor: 'rgba(255,90,74,.25)' }}>
        <div className="sr-toolcard-head">
          <span className="sr-toolcard-mark" style={{ filter: 'saturate(.4)' }}><FilmIcon size={13} /></span>
          <div>
            <div className="sr-toolcard-title">StoryReel · render failed</div>
            <div className="sr-toolcard-sub">{message}</div>
          </div>
        </div>
      </div>
    )
  }

  return <RenderedCard payload={payload} />
}

function RenderedCard({ payload }: { payload: RenderPayload }) {
  const [index, setIndex] = useState(0)
  const active = payload.parts[Math.min(index, payload.parts.length - 1)] ?? payload.parts[0]
  if (active === undefined) return <Pending stage="No playable part in the render." />

  return (
    <div className="sr-toolcard">
      <div className="sr-toolcard-head">
        <span className="sr-toolcard-mark"><FilmIcon size={13} /></span>
        <div style={{ minWidth: 0 }}>
          <div className="sr-toolcard-title">{payload.projectTitle}</div>
          <div className="sr-toolcard-sub">
            {payload.parts.length} {payload.parts.length === 1 ? 'part' : 'parts'} rendered · vertical 9:16
          </div>
        </div>
        <button type="button" className="sr-button primary" style={{ marginLeft: 'auto', height: 27 }}
          onClick={() => openStudio(payload.projectId)}>
          <PlayIcon size={11} /> Open studio
        </button>
      </div>
      <div className="sr-toolcard-body">
        <div className="sr-toolcard-video">
          <video key={active.url} src={active.url} poster={active.posterUrl} controls playsInline preload="metadata" />
        </div>
        <div className="sr-toolcard-info">
          <div className="sr-toolcard-row">
            <strong style={{ color: 'var(--dsw-alias-label-primary, #fff)' }}>{active.title}</strong>
            {payload.parts.length > 1 ? (
              <span className="sr-chip">Part {index + 1} / {payload.parts.length}</span>
            ) : null}
          </div>
          <div className="sr-toolcard-row">
            <span className="sr-chip">{duration(active.duration)}</span>
            <span className="sr-chip">{size(active.bytes)}</span>
            <span className="sr-chip">1080 × 1920</span>
            {active.voice !== undefined ? <span className="sr-chip">{active.voice.provider === 'none' ? 'Score only' : active.voice.provider === 'edge' ? `Neural · ${(active.voice.name ?? '').replace(/^en-[A-Z]+-/, '').replace(/Neural$/, '')}` : 'Local voice'}</span> : null}
          </div>
          {payload.parts.length > 1 ? (
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>
              {payload.parts.map((part, partIndex) => (
                <button key={part.partId} type="button" className="sr-tab" data-active={partIndex === index}
                  style={{ height: 24, fontSize: 10 }}
                  onClick={() => setIndex(partIndex)}>
                  Part {partIndex + 1}
                </button>
              ))}
            </div>
          ) : null}
          {payload.note !== undefined ? (
            <div className="sr-toolcard-row" style={{ marginTop: 7, color: 'var(--dsw-alias-label-tertiary, #8b93a2)', fontSize: 10.5 }}>
              {payload.note}
            </div>
          ) : null}
          <div className="sr-toolcard-actions">
            <a className="sr-button" href={active.url} download title={active.videoPath}>
              <DownloadIcon size={11} /> Download MP4
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
