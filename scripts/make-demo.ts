/**
 * Writes the demo short used in the README screenshots:
 * "What If the City Went Dark? — 14B", one complete part about Maya, 17.
 *
 *   pnpm demo          write the project (no render)
 *   pnpm demo render   write and render the part, including voiceover
 */
import { homedir } from 'node:os'
import { join } from 'node:path'
import { StoryReelService } from '../src/host/service.ts'
import type { PartSpec, ProjectSpec, SceneSpec } from '../src/shared/types.ts'

const root = process.env.STORYREEL_ROOT ?? join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'storyreel')
const service = new StoryReelService({ root })
const projectId = 'what-if-the-city-went-dark'

const scenes: SceneSpec[] = [
  {
    set: 'abstract',
    palette: 'midnight',
    camera: 'push-in',
    props: ['particles'],
    duration: 4,
    transition: 'fade',
    title: { eyebrow: 'A StoryReel short', text: '14B', subtitle: 'The night Maya almost left.' },
    narration: 'This is the story of the night I almost left.',
  },
  {
    set: 'room',
    palette: 'ember',
    camera: 'push-in',
    props: ['hero', 'suitcase', 'plant', 'mug'],
    fx: ['grain'],
    transition: 'fade',
    captions: ['9:41 PM. One suitcase by the door.', 'In the morning, Maya would be gone.'],
    narration: 'I had one suitcase, one bus ticket, and seventeen years of practice at leaving.',
    sfx: ['click'],
  },
  {
    set: 'city',
    variant: 'normal',
    palette: 'midnight',
    camera: 'pan-right',
    props: ['moon', 'stars', 'hero', 'power-lines'],
    fx: ['grain'],
    transition: 'fade',
    captions: ['She had memorized every way out.', 'Not one way to say goodbye.'],
    narration: 'I knew every bus, every train, every back door. I just never knew how to say goodbye.',
  },
  {
    set: 'city',
    variant: 'blackout',
    palette: 'noir',
    camera: 'push-in',
    props: ['stars', 'hero', 'power-lines'],
    fx: ['grain', 'flicker'],
    transition: 'flash',
    captions: ['9:41 PM. Every light goes out.', 'The city goes quiet.'],
    narration: 'At 9:41, every light went out. The city did not scream. It went quiet.',
    sfx: ['blackout'],
  },
  {
    set: 'room',
    variant: 'blackout',
    palette: 'ember',
    camera: 'push-in',
    props: ['hero', 'candle', 'plant', 'suitcase'],
    fx: ['flicker'],
    transition: 'fade',
    captions: ['Her phone dies in her hand.', 'Downstairs, the bakery is dark.'],
    narration: 'My phone died in my hand. The ticket was on the table. And downstairs, my mother was alone in the bakery.',
    sfx: ['heartbeat'],
  },
  {
    set: 'corridor',
    variant: 'emergency',
    palette: 'emergency',
    camera: 'drift-up',
    props: ['hero', 'alarm'],
    fx: ['flicker'],
    transition: 'fade',
    captions: ['Fourteen floors.', 'One candle.'],
    narration: 'I took the stairs. Fourteen floors. One candle. Her voice at the bottom.',
    sfx: ['alarm'],
  },
  {
    set: 'street',
    variant: 'blackout',
    palette: 'cold',
    camera: 'pan-left',
    props: ['rain', 'hero', 'streetlamp'],
    fx: ['rain', 'grain'],
    transition: 'fade',
    captions: ['One sign still burns.', 'Her mother is still there.'],
    narration: 'The bakery sign was the only light on the block. Mom was inside, kneading dough by flashlight.',
    sfx: ['wind'],
  },
  {
    set: 'portrait',
    palette: 'ember',
    camera: 'push-in',
    props: ['hero'],
    fx: ['flicker'],
    transition: 'fade',
    captions: ['"You packed."', '"The bus leaves at six."'],
    narration: 'She looked up and said, "You packed." I said, "The bus leaves at six." She said, "I know."',
    sfx: ['click'],
  },
  {
    set: 'dawn',
    variant: 'dawn',
    palette: 'dawn',
    camera: 'pull-out',
    props: ['sun', 'birds', 'hero', 'mother'],
    fx: ['grain'],
    transition: 'fade',
    captions: ['They watch the city come back.', 'One block at a time.'],
    narration: 'We stood in the doorway until the sky turned gray. Then gold. The city came back one block at a time.',
    sfx: ['dawn'],
  },
  {
    set: 'dawn',
    variant: 'dawn',
    palette: 'dawn',
    camera: 'drift-up',
    props: ['sun', 'birds', 'hero', 'mother'],
    fx: ['grain'],
    transition: 'fade',
    captions: ['She missed the six o\'clock bus.', 'She didn\'t miss the light.'],
    narration: 'I missed the six o\'clock bus. I did not miss the light.',
  },
]

const part: PartSpec = {
  id: 'part-1',
  title: '14B',
  hook: 'At 9:41 PM, Maya has one suitcase, one bus ticket, and one person she cannot leave behind.',
  scenes,
}

const existing = await service.list()
const found = existing.find(project => project.id === projectId)
if (found === undefined) {
  const spec: ProjectSpec = {
    title: 'What If the City Went Dark?',
    premise: 'At 9:41 PM, the city loses power. Maya, 17, has one bus ticket out — and one person she cannot leave behind.',
    protagonist: {
      name: 'Maya',
      age: 17,
      want: 'to leave the city for art school and never come back',
      fear: 'becoming her mother, who stayed',
      detail: 'red scarf',
    },
    voice: { provider: 'auto', name: 'en-US-AvaNeural', rate: 0.9 },
    palette: 'midnight',
    accent: '#E4572E',
    handle: '@storyreel',
    parts: [{ id: 'part-1', title: part.title, hook: part.hook }],
  }
  const created = await service.create(spec)
  console.log('created', created.project.id, created.dir)
} else {
  console.log('using existing', found.id)
}

const written = await service.write(projectId, 'part-1', part)
console.log('wrote', written.part.id, written.part.scenes.length, 'scenes', written.part.duration, 's')

if (process.argv[2] === 'render' || process.argv[2] === 'part-1') {
  const result = await service.render(projectId, ['part-1'], undefined)
  console.log(JSON.stringify(result, null, 2))
}
