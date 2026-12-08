import { homedir } from 'node:os'
import { join } from 'node:path'
import { StoryReelService } from '../src/host/service.ts'
import type { PartSpec, ProjectSpec, SceneSpec } from '../src/shared/types.ts'

const root = process.env.STORYREEL_ROOT ?? join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'storyreel')
const service = new StoryReelService({ root })
const projectId = 'what-if-the-city-went-dark'

const p1: SceneSpec[] = [
  { set: 'abstract', palette: 'midnight', camera: 'push-in', props: ['particles'], title: { eyebrow: 'What if', text: 'The Whole City Went Dark?', subtitle: 'Part 1 · The First Hour' }, duration: 4, transition: 'fade' },
  { set: 'city', variant: 'normal', palette: 'midnight', camera: 'pan-right', props: ['moon', 'stars', 'person', 'power-lines'], fx: ['grain'], captions: ['9:41 PM. The city is loud, awake, and certain.', 'Then the hum stops.'], sfx: ['blackout'], transition: 'fade' },
  { set: 'city', variant: 'blackout', palette: 'noir', camera: 'push-in', props: ['stars', 'person', 'power-lines'], fx: ['grain', 'flicker'], captions: ['Every window goes dark at the same second.', 'Not a storm. Not a grid failure.', 'Something switched us off.'], transition: 'fade' },
  { set: 'street', variant: 'blackout', palette: 'cold', camera: 'pan-left', props: ['rain', 'car', 'person'], fx: ['rain', 'grain'], captions: ['Cars coast to a stop. Streetlights die.', 'A million people look up at the same sky.'], sfx: ['whoosh'], transition: 'fade' },
  { set: 'room', variant: 'blackout', palette: 'ember', camera: 'push-in', props: ['person', 'candle', 'plant'], fx: ['flicker'], captions: ['In apartment 14B, a candle becomes the whole world.', 'The phone drops to one bar.'], sfx: ['heartbeat'], transition: 'fade' },
  { set: 'rooftop', variant: 'blackout', palette: 'midnight', camera: 'drift-up', props: ['moon', 'stars', 'person', 'antenna'], fx: ['grain'], captions: ['On the roof, the silence is so complete', 'you can hear the city breathing.'], sfx: ['wind'], transition: 'fade' },
  { set: 'corridor', variant: 'emergency', palette: 'emergency', camera: 'push-in', props: ['person', 'alarm'], fx: ['flicker'], captions: ['At Mercy General, backup power kicks in.', 'Forty seconds later, it doesn\'t.'], sfx: ['alarm'], transition: 'flash' },
  { set: 'city', variant: 'blackout', palette: 'noir', camera: 'pull-out', props: ['stars', 'power-lines'], fx: ['grain', 'flicker'], captions: ['And somewhere under the streets, a low hum begins.', 'The blackout was not an accident.'], sfx: ['riser'], transition: 'fade' },
]

const p2: SceneSpec[] = [
  { set: 'abstract', palette: 'cold', camera: 'push-in', props: ['particles'], title: { eyebrow: 'Part 2', text: 'The Long Night', subtitle: '3:00 AM · No signal' }, duration: 3.8, transition: 'fade' },
  { set: 'street', variant: 'blackout', palette: 'cold', camera: 'pan-right', props: ['rain', 'person', 'car'], fx: ['rain', 'grain'], captions: ['3:00 AM. The rain is the only sound left.', 'No sirens. No phones. No news.'], sfx: ['wind'], transition: 'fade' },
  { set: 'room', variant: 'blackout', palette: 'ember', camera: 'push-in', props: ['person', 'candle', 'plant'], fx: ['flicker'], captions: ['The neighbors meet in the stairwell with candles.', 'Names are exchanged. Bread is split.'], sfx: ['click'], transition: 'fade' },
  { set: 'candle', palette: 'ember', camera: 'push-in', props: ['mug', 'photo'], fx: ['flicker', 'embers'], captions: ['For the first time in years, nobody is scrolling.', 'Everyone is looking at each other.'], sfx: ['heartbeat'], transition: 'fade' },
  { set: 'corridor', variant: 'emergency', palette: 'emergency', camera: 'drift-up', props: ['person', 'alarm'], fx: ['flicker'], captions: ['At the hospital, Dr. Reyes counts the generators.', 'She has enough for six more hours.'], sfx: ['alarm'], transition: 'fade' },
  { set: 'street', variant: 'blackout', palette: 'cold', camera: 'pan-left', props: ['rain', 'car'], fx: ['rain'], captions: ['Then a car radio crackles to life.', 'A voice reads numbers. Coordinates.'], sfx: ['click'], transition: 'fade' },
  { set: 'rooftop', variant: 'blackout', palette: 'cold', camera: 'pull-out', props: ['moon', 'stars', 'person'], fx: ['fog', 'grain'], captions: ['The numbers point to the old reservoir.', 'Under the water, something is glowing.'], sfx: ['riser'], transition: 'fade' },
]

const p3: SceneSpec[] = [
  { set: 'abstract', palette: 'dawn', camera: 'push-in', props: ['particles'], title: { eyebrow: 'Part 3', text: 'The First Light', subtitle: '5:58 AM' }, duration: 3.8, transition: 'fade' },
  { set: 'dawn', variant: 'dawn', palette: 'dawn', camera: 'push-in', props: ['sun', 'birds', 'person'], fx: ['grain'], captions: ['5:58 AM. The eastern sky turns gray.', 'Then gold.'], sfx: ['dawn'], transition: 'fade' },
  { set: 'city', variant: 'dawn', palette: 'dawn', camera: 'pan-right', props: ['person', 'birds'], fx: ['grain'], captions: ['One block comes back first.', 'Then another. The city exhales.'], transition: 'fade' },
  { set: 'street', variant: 'normal', palette: 'dawn', camera: 'pan-left', props: ['streetlamp', 'person', 'fog'], fx: ['fog'], captions: ['But the streets are empty.', 'Every door is open.'], sfx: ['wind'], transition: 'fade' },
  { set: 'room', variant: 'dawn', palette: 'dawn', camera: 'pull-out', props: ['person', 'candle', 'plant'], fx: ['grain'], captions: ['In 14B, the candle is still burning.', 'Nobody wants to blow it out.'], sfx: ['heartbeat'], transition: 'fade' },
  { set: 'rooftop', variant: 'dawn', palette: 'dawn', camera: 'drift-up', props: ['person', 'antenna'], fx: ['grain'], captions: ['On the roof, the hum is gone.', 'But the skyline has one more tower than before.'], sfx: ['riser'], transition: 'fade' },
  { set: 'abstract', palette: 'noir', camera: 'push-in', props: ['particles'], title: { eyebrow: 'The end?', text: 'Would You Stay in the Dark?', subtitle: 'Follow for the next story.' }, duration: 5, sfx: ['dawn'], transition: 'fade' },
]

const parts: PartSpec[] = [
  { id: 'part-1', title: 'The First Hour', hook: 'At 9:41 PM, every light in the city goes out at once.', scenes: p1 },
  { id: 'part-2', title: 'The Long Night', hook: 'By 3 AM, the blackout has a voice.', scenes: p2 },
  { id: 'part-3', title: 'The First Light', hook: 'At dawn, the city comes back — but not the same.', scenes: p3 },
]

const existing = await service.list()
if (!existing.some(project => project.id === projectId)) {
  const spec: ProjectSpec = {
    title: 'What If the City Went Dark?',
    premise: 'At 9:41 PM, every light in the city goes out. By dawn, the blackout is the least strange thing that happened.',
    palette: 'midnight',
    accent: '#FFB347',
    handle: '@storyreel',
    parts: parts.map(part => ({ id: part.id, title: part.title, hook: part.hook })),
  }
  const created = await service.create(spec)
  console.log('created', created.project.id, created.dir)
}
for (const part of parts) {
  const result = await service.write(projectId, part.id!, part)
  console.log('wrote', result.part.id, result.part.scenes.length, 'scenes', result.part.duration, 's')
}
const renderArg = process.argv[2]
if (renderArg === 'render' || renderArg === 'part-1' || renderArg === 'part-2' || renderArg === 'part-3') {
  const only = renderArg === 'render' ? undefined : [renderArg]
  const result = await service.render(projectId, only, undefined)
  console.log(JSON.stringify(result, null, 2))
}
