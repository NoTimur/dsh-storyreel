/** Browser API for the StoryReel studio: project JSON and range-streamed media. */
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { StoryValidationError } from './store.ts'
import type { StoryReelService } from './service.ts'

const MAX_BODY = 1_000_000
const MEDIA_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ass': 'text/plain; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
}

interface ConnectionLike {
  requestRejection?(request: { readonly headers: IncomingMessage['headers'] }): 401 | 403 | undefined
}

function json(res: ServerResponse, status: number, value: unknown): void {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(body)
}

function fail(res: ServerResponse, status: number, message: string): void {
  json(res, status, { error: message })
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.byteLength
    if (size > MAX_BODY) throw new Error('request body is too large')
    chunks.push(buffer)
  }
  if (chunks.length === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
}

function decodePathPart(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    throw new Error('invalid path encoding')
  }
}

/** Serve one media file with HTTP Range support for the browser video element. */
async function serveMedia(req: IncomingMessage, res: ServerResponse, service: StoryReelService, projectId: string, file: string): Promise<void> {
  const path = service.mediaPath(projectId, file)
  let info
  try {
    info = await stat(path)
  } catch {
    fail(res, 404, 'media not found')
    return
  }
  if (!info.isFile()) {
    fail(res, 404, 'media not found')
    return
  }
  const type = MEDIA_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream'
  const headers: Record<string, string | number> = {
    'content-type': type,
    'accept-ranges': 'bytes',
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
  }
  const range = req.headers.range
  if (range !== undefined) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim())
    if (match === null) {
      res.writeHead(416, { 'content-range': `bytes */${info.size}` })
      res.end()
      return
    }
    const start = match[1] === '' ? Math.max(0, info.size - Number(match[2])) : Number(match[1])
    const end = match[1] === '' || match[2] === '' ? info.size - 1 : Math.min(Number(match[2]), info.size - 1)
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= info.size) {
      res.writeHead(416, { 'content-range': `bytes */${info.size}` })
      res.end()
      return
    }
    res.writeHead(206, {
      ...headers,
      'content-range': `bytes ${start}-${end}/${info.size}`,
      'content-length': end - start + 1,
    })
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    createReadStream(path, { start, end }).pipe(res)
    return
  }
  res.writeHead(200, { ...headers, 'content-length': info.size })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(path).pipe(res)
}

/** Build the request handler mounted at `/storyreel-api`. */
export function createStoryApi(ctx: Context, service: StoryReelService): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const connection = ctx.get('connection') as ConnectionLike | undefined
  return async (req, res) => {
    try {
      const rejection = connection?.requestRejection?.({ headers: req.headers })
      if (rejection !== undefined) {
        fail(res, rejection, 'DSH authentication required')
        return
      }
      if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'POST') {
        fail(res, 405, 'method not allowed')
        return
      }
      const url = new URL(req.url ?? '/', 'http://storyreel.invalid')
      const path = url.pathname.startsWith('/storyreel-api')
        ? url.pathname.slice('/storyreel-api'.length) || '/'
        : url.pathname
      const segments = path.split('/').filter(Boolean).map(decodePathPart)

      if (segments.length === 1 && segments[0] === 'health') {
        json(res, 200, { ok: true, root: service.root })
        return
      }
      if (segments.length === 1 && segments[0] === 'projects' && (req.method === 'GET' || req.method === 'HEAD')) {
        json(res, 200, { root: service.root, projects: await service.list() })
        return
      }
      if (segments.length === 1 && segments[0] === 'projects' && req.method === 'POST') {
        const body = await readJson(req)
        if (typeof body !== 'object' || body === null) throw new StoryValidationError('body must be a JSON object')
        const spec = body as Record<string, unknown>
        if (typeof spec.title !== 'string' || typeof spec.premise !== 'string' || !Array.isArray(spec.parts)) {
          throw new StoryValidationError('title, premise, and parts are required')
        }
        if (typeof spec.protagonist !== 'object' || spec.protagonist === null) {
          throw new StoryValidationError('protagonist is required')
        }
        const created = await service.create({
          title: spec.title,
          premise: spec.premise,
          protagonist: spec.protagonist as never,
          ...typeof spec.voice === 'object' && spec.voice !== null ? { voice: spec.voice as never } : {},
          parts: spec.parts as Array<{ title: string; hook?: string }>,
          ...typeof spec.palette === 'string' ? { palette: spec.palette as never } : {},
          ...typeof spec.accent === 'string' ? { accent: spec.accent } : {},
          ...typeof spec.handle === 'string' ? { handle: spec.handle } : {},
        })
        json(res, 201, { project: created.project, directory: created.dir })
        return
      }
      if (segments.length === 2 && segments[0] === 'projects' && (req.method === 'GET' || req.method === 'HEAD')) {
        json(res, 200, await service.detail(segments[1]!))
        return
      }
      if (segments.length === 3 && segments[0] === 'projects' && segments[2] === 'render' && req.method === 'POST') {
        const body = await readJson(req)
        const record = typeof body === 'object' && body !== null ? body as Record<string, unknown> : {}
        const parts = Array.isArray(record.parts) ? record.parts.filter((part): part is string => typeof part === 'string') : undefined
        // Start immediately and let the studio poll the project. Consume the
        // rejection here so a failed render is visible as a part status.
        void service.render(segments[1]!, parts).catch((error: unknown) => {
          ctx.logger?.warn?.('StoryReel render failed', error)
        })
        json(res, 202, { accepted: true, projectId: segments[1] })
        return
      }
      if (segments.length >= 3 && segments[0] === 'media') {
        const projectId = segments[1]!
        const file = segments.slice(2).join('/')
        await serveMedia(req, res, service, projectId, file)
        return
      }
      fail(res, 404, 'not found')
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const status = error instanceof StoryValidationError ? 400 : message.includes('too large') ? 413 : 500
      if (status === 500) ctx.logger?.warn?.('StoryReel API error', error)
      if (!res.headersSent) fail(res, status, message)
      else res.end()
    }
  }
}
