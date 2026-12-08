import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { StoryStore, StoryValidationError, slugify } from '../src/host/store.ts'
import { resolvePart } from '../src/host/service.ts'

async function withStore(run: (store: StoryStore) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'storyreel-store-'))
  try {
    await run(new StoryStore(root))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const protagonist = { name: 'Maya', age: 17, want: 'to leave the city', fear: 'becoming her mother' }

const part = {
  title: 'The First Hour',
  hook: 'At 9:41 PM, the lights go out.',
  scenes: [
    { set: 'city' as const, variant: 'normal', captions: ['The city is loud and certain.', 'Then the hum stops.'], narration: 'The city is loud, and then the hum stops.' },
    { set: 'room' as const, captions: ['A candle becomes the whole world.'], sfx: ['heartbeat' as const] },
  ],
}

test('slugify produces stable URL-safe ids', () => {
  assert.equal(slugify('What If the City Went Dark?'), 'what-if-the-city-went-dark')
  assert.equal(slugify('  ...  '), 'story')
})

test('create and writePart normalize a series', async () => {
  await withStore(async store => {
    const created = await store.create({
      title: 'What If the City Went Dark?',
      premise: 'One night without power changes everything.',
      protagonist,
      parts: [{ title: 'The First Hour' }, { title: 'The Long Night' }],
    })
    assert.equal(created.id, 'what-if-the-city-went-dark')
    assert.equal(created.parts.length, 2)
    assert.equal(created.protagonist.name, 'Maya')
    assert.equal(created.voice.provider, 'auto')
    const written = await store.writePart(created.id, '1', part)
    assert.equal(written.part.scenes.length, 2)
    assert.equal(written.part.scenes[0]?.set, 'city')
    assert.match(written.part.scenes[0]?.narration ?? '', /hum stops/)
    assert.ok(written.part.duration > 4)
    assert.deepEqual(written.part.scenes[1]?.sfx, ['heartbeat'])
    const detail = await store.detailById(created.id)
    assert.equal(detail.partViews[0]?.scenes.length, 2)
    assert.match(detail.partViews[0]?.scenes[0]?.captions[0] ?? '', /city is loud/)
  })
})

test('invalid scene vocabulary is rejected with a useful message', async () => {
  await withStore(async store => {
    const created = await store.create({ title: 'Test', premise: 'Test', protagonist, parts: [{ title: 'One' }] })
    await assert.rejects(
      store.writePart(created.id, '1', { title: 'One', scenes: [{ set: 'moon-base', captions: ['x'] } as never] }),
      (error: unknown) => error instanceof StoryValidationError && /set must be one of/.test(error.message),
    )
    await assert.rejects(
      store.writePart(created.id, '1', { title: 'One', scenes: [{ set: 'city', captions: [] }] }),
      /needs captions or a title card/,
    )
  })
})

test('resolvePart accepts id, title, and one-based index', async () => {
  await withStore(async store => {
    const created = await store.create({ title: 'Test', premise: 'Test', protagonist, parts: [{ title: 'One' }, { title: 'Two' }] })
    const project = await store.get(created.id)
    assert.equal(resolvePart(project, 'two').title, 'Two')
    assert.equal(resolvePart(project, 'two').title, 'Two')
    assert.equal(resolvePart(project, '1').title, 'One')
    assert.throws(() => resolvePart(project, 'nine'), /was not found/)
  })
})

test('a later write replaces the part without disturbing its siblings', async () => {
  await withStore(async store => {
    const created = await store.create({ title: 'Test', premise: 'Test', protagonist, parts: [{ title: 'One' }, { title: 'Two' }] })
    await store.writePart(created.id, '1', part)
    await store.writePart(created.id, '2', { title: 'Two', scenes: [{ set: 'abstract', title: { text: 'Two' } }] })
    const project = await store.get(created.id)
    assert.equal(project.parts[0]?.scenes.length, 2)
    assert.equal(project.parts[1]?.scenes[0]?.title?.text, 'Two')
  })
})
