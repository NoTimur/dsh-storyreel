import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { buildAss, assColor } from '../src/host/render/ass.ts'
import { renderSoundBed } from '../src/host/render/audio.ts'
import { narrationForScene, prepareNarration } from '../src/host/render/voice.ts'
import { renderSceneSvg } from '../src/host/render/svg.ts'
import { SCENE_SETS, type Part, type Project, type Scene } from '../src/shared/types.ts'

const project: Project = {
  version: 1,
  id: 'test',
  title: 'Test Series',
  premise: 'Test premise',
  protagonist: { name: 'Maya', age: 17, want: 'to leave', fear: 'the dark' },
  voice: { provider: 'none', name: 'en-US-AvaNeural', rate: 0.92 },
  palette: 'midnight',
  accent: '#FFB347',
  handle: '@storyreel',
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  width: 1080,
  height: 1920,
  fps: 30,
  parts: [],
}

function scene(overrides: Partial<Scene> = {}): Scene {
  return {
    id: 'scene-1', duration: 5, set: 'city', palette: 'midnight', camera: 'push-in',
    fx: [], captions: ['The city is loud and certain.'], sfx: [], transition: 'fade', ...overrides,
  }
}

test('every scene set paints a 1080x1920 SVG without text', () => {
  for (const set of SCENE_SETS) {
    const svg = renderSceneSvg(scene({ set }), { ...project, palette: 'midnight' })
    assert.match(svg, /^<svg xmlns=/)
    assert.match(svg, /width="1080" height="1920"/)
    assert.equal(svg.includes('<text'), false, `${set} must not paint text into the art`)
  }
})

test('captions use positioned title bands and an accent highlight', () => {
  const part: Part = {
    id: 'part-1', title: 'One', status: 'draft', duration: 10,
    scenes: [
      scene({ id: 'a', title: { eyebrow: 'Part 1', text: 'A Very Long Hook Title', subtitle: 'Nine PM' }, captions: [], duration: 5 }),
      scene({ id: 'b', captions: ['The city is loud and certain.', 'Then the hum stops.'], duration: 5 }),
    ],
  }
  project.parts = [part]
  const ass = buildAss({
    project, partIndex: 0,
    scenes: [
      { scene: part.scenes[0]!, start: 0, duration: 5 },
      { scene: part.scenes[1]!, start: 5, duration: 5 },
    ],
    duration: 10,
  })
  assert.match(ass, /Dialogue: .*\\pos\(540,930\)/)
  assert.match(ass, /Dialogue: .*\\pos\(540,1185\)/)
  assert.match(ass, /PART 1/)
  assert.doesNotMatch(ass, /PART 1 \/ 1/)
  assert.match(ass, /\\c&H0047B3FF&/, 'accent colour should highlight the active word')
  assert.equal(assColor('#FFB347'), '&H0047B3FF&')
})

test('narration falls back to captions and title cards', () => {
  assert.equal(narrationForScene(scene({ captions: ['One line.', 'Two lines.'] })), 'One line. Two lines.')
  assert.equal(narrationForScene(scene({ captions: [], title: { text: '14B', subtitle: 'A short.' } })), '14B. A short.')
  assert.equal(narrationForScene(scene({ captions: [], title: undefined, narration: 'Spoken.' })), 'Spoken.')
})

test('a score-only project produces no narration clips', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'storyreel-voice-'))
  try {
    const part: Part = {
      id: 'part-1', title: 'One', status: 'draft', duration: 4,
      scenes: [scene({ captions: ['A line.'] })],
    }
    project.parts = [part]
    const result = await prepareNarration({ ...project, voice: { provider: 'none', name: 'x', rate: 1 } }, part, dir)
    assert.equal(result.clips.size, 0)
    assert.equal(result.voice.provider, 'none')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('sound bed is a stereo RIFF wave with signal', () => {
  const wav = renderSoundBed({
    duration: 3,
    palette: 'midnight',
    partIndex: 0,
    cues: [{ time: 0.5, sfx: ['blackout', 'heartbeat'] }],
    resolve: false,
  })
  assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF')
  assert.equal(wav.subarray(8, 12).toString('ascii'), 'WAVE')
  assert.ok(wav.byteLength > 300_000)
  let peak = 0
  for (let offset = 44; offset + 1 < wav.byteLength; offset += 2) {
    peak = Math.max(peak, Math.abs(wav.readInt16LE(offset)))
  }
  assert.ok(peak > 1000, 'bed should not be silent')
})

test('render smoke produces a playable 1080x1920 MP4 when enabled', { skip: process.env.RUN_RENDER_TESTS !== '1' }, async () => {
  const { renderPart } = await import('../src/host/render/render.ts')
  const { execFileSync } = await import('node:child_process')
  const dir = await mkdtemp(join(tmpdir(), 'storyreel-render-'))
  try {
    const part: Part = {
      id: 'part-1', title: 'Smoke', status: 'draft', duration: 3,
      scenes: [scene({ duration: 3, captions: ['One short line.'], title: undefined })],
    }
    project.parts = [part]
    const result = await renderPart({ project, part, projectDir: dir })
    const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height,codec_name', '-of', 'json', result.videoPath], { encoding: 'utf8' })
    const streams = JSON.parse(probe).streams as Array<{ width: number; height: number; codec_name: string }>
    assert.equal(streams[0]?.width, 1080)
    assert.equal(streams[0]?.height, 1920)
    assert.equal(streams[0]?.codec_name, 'h264')
    assert.ok((await readFile(result.assPath, 'utf8')).includes('[Script Info]'))
    await writeFile(join(dir, 'ok'), 'ok')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
