/** Studio HTTP client. Same-origin; DSH's browser cookie authenticates every call. */
import type { ProjectDetail, ProjectSummary } from '../shared/types.ts'

const BASE = '/storyreel-api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...init?.body === undefined ? {} : { 'content-type': 'application/json' },
      ...init?.headers,
    },
  })
  const text = await response.text()
  let body: unknown = undefined
  try {
    body = text === '' ? undefined : JSON.parse(text)
  } catch {
    body = undefined
  }
  if (!response.ok) {
    const message = typeof body === 'object' && body !== null && 'error' in body
      ? String((body as { error: unknown }).error)
      : `StoryReel request failed (${response.status})`
    throw new Error(message)
  }
  return body as T
}

export async function fetchProjects(): Promise<{ root: string; projects: ProjectSummary[] }> {
  return request('/projects')
}

export async function fetchProject(projectId: string): Promise<ProjectDetail> {
  return request(`/projects/${encodeURIComponent(projectId)}`)
}

export async function startRender(projectId: string, parts?: string[]): Promise<void> {
  await request(`/projects/${encodeURIComponent(projectId)}/render`, {
    method: 'POST',
    body: JSON.stringify(parts === undefined ? {} : { parts }),
  })
}
