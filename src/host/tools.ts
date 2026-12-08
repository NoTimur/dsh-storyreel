/** Model-facing StoryReel tools. */
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import {
  CAMERAS, PALETTES, SCENE_FX, SCENE_SETS, SFX, TRANSITIONS,
  type PaletteName, type SceneSpec, type Protagonist, type VoiceSettings,
} from '../shared/types.ts'
import { resolvePart, StoryReelService } from './service.ts'

const SCENE_PARAMETERS = {
  type: 'array' as const,
  required: true as const,
  description: 'Ordered scenes. 4-8 scenes make one 30-60s part.',
  items: {
    type: 'object' as const,
    additionalProperties: false,
    properties: {
      set: {
        type: 'string' as const, required: true as const, enum: SCENE_SETS,
        description: 'Illustration set. city = skyline from a rooftop, rooftop = figure on a ledge, room = interior window, candle = table close-up, portrait = chest-up protagonist close-up, street = rainy street, corridor = emergency hallway, dawn = hopeful sunrise, abstract = title/hook space.',
      },
      variant: {
        type: 'string' as const,
        description: 'Set-specific mood, e.g. normal, blackout, dawn, rain, emergency. Blackout removes most lit windows.',
      },
      props: {
        type: 'array' as const,
        items: { type: 'string' as const },
        description: 'Semantic props replacing the set defaults. Use `hero` for the protagonist (adds their consistent visual detail). Known: hero, person, mother, suitcase, moon, stars, rain, fog, embers, car, cat, plant, candle, mug, photo, hands, alarm, power-lines, antenna, water-tower, particles, plane, birds, sun, streetlamp, tv.',
      },
      palette: { type: 'string' as const, enum: PALETTES, description: 'Override the series palette for this scene.' },
      camera: { type: 'string' as const, enum: CAMERAS, description: 'Camera move. Default push-in.' },
      fx: {
        type: 'array' as const, items: { type: 'string' as const, enum: SCENE_FX },
        description: 'Post effects. flicker = practical-light wobble, grain = film texture.',
      },
      captions: {
        type: 'array' as const, items: { type: 'string' as const },
        description: 'Caption cards, shown one at a time with word highlighting. 1-3 cards per scene, 4-12 words each. Write spoken-style, present tense.',
      },
      narration: {
        type: 'string' as const,
        description: 'Voiceover line for this scene, 1-2 sentences in the protagonist\'s close-third or first-person voice. If omitted, the captions are read aloud.',
      },
      title: {
        type: 'object' as const,
        additionalProperties: false,
        description: 'Full-frame title card. Use only for hooks, chapter cards, and final lines; hides captions.',
        properties: {
          eyebrow: { type: 'string' as const, description: 'Small overline, e.g. PART 2 or 9:41 PM.' },
          text: { type: 'string' as const, required: true as const, description: 'Large title, at most 8 words.' },
          subtitle: { type: 'string' as const, description: 'Supporting line.' },
        },
      },
      duration: { type: 'number' as const, description: 'Seconds (1.6-15). Omit to derive from captions.' },
      sfx: {
        type: 'array' as const, items: { type: 'string' as const, enum: SFX },
        description: 'Sound cues at the scene start.',
      },
      transition: { type: 'string' as const, enum: TRANSITIONS, description: 'Transition into this scene.' },
    },
  },
}

const GUIDE = `# StoryReel story guide

You are writing a vertical 9:16 short about **one person**. The viewer must feel what they feel, not admire a premise.

## The protagonist comes first
Every project needs a protagonist with four things:
- **Want** — what they are trying to get before the story starts.
- **Fear** — what they are running from, or what they are afraid of becoming.
- **Stake** — what they lose if they fail. Make it personal, not civic.
- **Detail** — one visual detail you can repeat: a red scarf, a yellow raincoat, a cracked phone.

Write every scene from inside that person's experience. If a scene could happen to anyone, rewrite it or cut it. Use \`hero\` in the scene props so the protagonist carries their visual detail through the film.

## The emotional arc of one part
A part is a complete feeling, even if the series continues:
1. **Ordinary world (1 scene).** Show the want in action, not in exposition.
2. **Disruption (1 scene).** The "what if" arrives and touches the protagonist personally.
3. **Choice (2-3 scenes).** They try to keep their old plan. The world makes that impossible.
4. **Cost (1-2 scenes).** They lose something, or see someone they love clearly for the first time.
5. **Turn (1 scene).** They choose differently. The choice is small and human.
6. **Afterglow / cliffhanger (1 scene).** Show the cost of the choice and one image that lingers.

7-10 scenes. 50-75 seconds. One part should feel like a short film, not a trailer for lore.

## Voice and captions
- Every scene gets a **narration** line: 1-2 spoken sentences, first person or very close third, present tense. This is what the voice actor reads.
- **Captions** are the on-screen version: 1-3 cards, 4-10 words each. They can be fragments, but they must carry the same feeling.
- Do not repeat the narration word-for-word in the captions. The voice carries the interior; the captions carry the image.
- The default voice is \`en-US-AvaNeural\` at 0.92x: intimate, unhurried. Choose \`en-US-AndrewNeural\` for a male protagonist.

## Scene rhythm
- Alternate scale: wide city → intimate room → close-up candle → wide dawn.
- Use \`title\` cards for the opening question, a midpoint reveal, and the final line.
- One scene = one still image with camera movement. Make the image do emotional work: the suitcase by the door, the empty chair, the two silhouettes at dawn.
- Use \`hero\` for the protagonist. Use \`mother\`, \`person\`, \`cat\`, etc. for the people and things around them.
- Keep the protagonist's visual detail visible whenever possible.

## Sets
- city: skyline at night from a rooftop.
- rooftop: a figure on a ledge above the city.
- room: an apartment window, sofa, candle, plant, suitcase.
- candle: tabletop close-up, the most intimate set.
- street: rain, lamps, a car; use for outside action.
- corridor: emergency hallway; use for stairs, hospitals, evacuations.
- dawn: sunrise over the city; the emotional payoff set.
- portrait: a chest-up close-up of the protagonist; use it for the line where the feeling lands.
- abstract: negative space for titles, questions, and chapter cards.

## Props and variants
Defaults place a person, moon, stars, rain, or candle. Replace defaults when the image needs a specific object.
- \`hero\` — the protagonist with their accent detail.
- \`mother\` — a second silhouette beside the hero (dawn, room).
- \`suitcase\` — a packed bag (room, street).
- \`phone\`, \`car\`, \`cat\`, \`plant\`, \`candle\`, \`mug\`, \`photo\`, \`alarm\`, \`power-lines\`, \`antenna\`, \`water-tower\`, \`particles\`, \`plane\`, \`birds\`, \`sun\`, \`streetlamp\`, \`tv\`, \`rain\`, \`fog\`, \`embers\`.
- \`variant\`: "blackout" removes most lit windows; "dawn" turns the sky warm; "rain" adds rain.
- \`fx\`: ["flicker"] for failing power, ["embers"] for fire, ["grain"] for film texture.

## Sound
- \`sfx\`: blackout, heartbeat, flicker, whoosh, impact, alarm, riser, click, wind, dawn. One or two per part; the score already carries the tension.
- Voice is generated per scene and mixed under the score. Let the narrator breathe: leave a little room after each line.

## Series (optional)
If the story continues, each part still follows one protagonist through one emotional turn. End on a concrete image, not a lore dump. A new part can change the want or raise the cost, but the viewer must recognize the same person.

## Rendering
- Render one part while iterating, then render the series.
- The latest render of each part is available in the StoryReel studio inside DSH, with a vertical player and the full storyboard.`

function text(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

/** Detach a domain object into the canonical JSON value a tool must return. */
function json(value: unknown): JsonValue {
  return JSON.parse(JSON.stringify(value)) as JsonValue
}

/** Register every StoryReel tool on the context. */
export function registerStoryTools(ctx: Context, service: StoryReelService): void {
  ctx.tools.register(defineTool({
    name: 'story_video_guide',
    description: 'Read the StoryReel writing guide: series structure, scene rhythm, caption voice, sets, props, and sound cues. Call this before writing your first part.',
    parameters: {},
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute() {
      return GUIDE
    },
  }))

  ctx.tools.register(defineTool({
    name: 'story_video_create',
    description: 'Create a vertical story-video project centred on one protagonist: their want, fear, and the "what if" that breaks their ordinary world. Parts start empty; write each one with story_video_write.',
    parameters: {
      title: { type: 'string', required: true, description: 'Series title, e.g. "What If the City Went Dark?"' },
      premise: { type: 'string', required: true, description: 'One or two sentences describing the promise of the series and the protagonist\'s personal stake.' },
      protagonist: {
        type: 'object', required: true, additionalProperties: false,
        description: 'The person the audience follows. Every scene and every line is written around this character.',
        properties: {
          name: { type: 'string', required: true, description: 'First name, e.g. Maya.' },
          age: { type: 'number', description: 'Age.' },
          want: { type: 'string', required: true, description: 'What they want before the story starts, e.g. "to leave the city for art school".' },
          fear: { type: 'string', required: true, description: 'What they are afraid of, e.g. "becoming her mother".' },
          detail: { type: 'string', description: 'One consistent visual detail, e.g. "red scarf".' },
        },
      },
      voice: {
        type: 'object', additionalProperties: false,
        description: 'Voiceover settings. Defaults to auto (Edge neural, flite fallback) with en-US-AvaNeural at 0.92x.',
        properties: {
          provider: { type: 'string', enum: ['auto', 'edge', 'flite', 'none'], description: 'TTS provider. auto tries Edge then local flite.' },
          name: { type: 'string', description: 'Edge voice name (e.g. en-US-AvaNeural, en-US-AndrewNeural) or flite voice (slt, kal, awb, rms).' },
          rate: { type: 'number', description: 'Speaking rate 0.7-1.2; 1 is normal.' },
        },
      },
      parts: {
        type: 'array', required: true,
        description: 'Planned parts in order, 1-12.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            title: { type: 'string', required: true, description: 'Part title, e.g. "The First Hour".' },
            hook: { type: 'string', description: 'One-line promise for this part.' },
          },
        },
      },
      palette: { type: 'string', enum: PALETTES, description: 'Series colour world. Default midnight.' },
      accent: { type: 'string', description: 'Caption accent colour as #RRGGBB. Default #FFB347.' },
      handle: { type: 'string', description: 'Watermark handle. Default @storyreel.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: text(value) }],
    },
    async execute(args) {
      const result = await service.create({
        title: args.title,
        premise: args.premise,
        protagonist: args.protagonist as Protagonist,
        ...args.voice === undefined ? {} : { voice: args.voice as Partial<VoiceSettings> },
        parts: args.parts.map(part => ({ title: part.title, ...part.hook === undefined ? {} : { hook: part.hook } })),
        ...args.palette === undefined ? {} : { palette: args.palette as PaletteName },
        ...args.accent === undefined ? {} : { accent: args.accent },
        ...args.handle === undefined ? {} : { handle: args.handle },
      })
      return json({
        projectId: result.project.id,
        title: result.project.title,
        protagonist: result.project.protagonist,
        voice: result.project.voice,
        directory: result.dir,
        parts: result.project.parts.map(part => ({ id: part.id, title: part.title })),
        next: `Write the first part with story_video_write (project "${result.project.id}", part "${result.project.parts[0]?.id ?? 'part-1'}").`,
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'story_video_write',
    description: 'Write or replace one part of a StoryReel series: title, optional hook, and 4-8 scenes. Captions become burned-in vertical subtitles with word highlighting; title scenes become full-frame cards. Read story_video_guide first for voice and rhythm.',
    parameters: {
      project: { type: 'string', required: true, description: 'Project id returned by story_video_create.' },
      part: { type: 'string', required: true, description: 'Part id, exact title, or 1-based number.' },
      title: { type: 'string', description: 'New part title. Omit to keep the current one.' },
      hook: { type: 'string', description: 'One-line promise for this part.' },
      scenes: SCENE_PARAMETERS,
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: text(value) }],
    },
    async execute(args) {
      const project = await service.store.get(args.project)
      const existing = resolvePart(project, args.part)
      const hook = args.hook ?? existing.hook
      const result = await service.write(args.project, args.part, {
        id: existing.id,
        title: args.title ?? existing.title,
        ...hook === undefined ? {} : { hook },
        scenes: args.scenes as SceneSpec[],
      })
      return json({
        projectId: result.project.id,
        partId: result.part.id,
        title: result.part.title,
        durationSeconds: result.part.duration,
        sceneCount: result.part.scenes.length,
        scenes: result.part.scenes.map(scene => ({
          id: scene.id,
          set: scene.set,
          duration: scene.duration,
          captions: scene.captions,
          ...scene.title === undefined ? {} : { title: scene.title.text },
        })),
        firstFrame: result.project.partViews.find(view => view.id === result.part.id)?.posterUrl,
        next: `Render it with story_video_render (project "${result.project.id}", parts ["${result.part.id}"]), or write the next part.`,
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'story_video_render',
    description: 'Render one or more StoryReel parts to 1080x1920 MP4 (H.264 + AAC) with a narrated voiceover, burned-in captions, synthesized score and sound design, a poster, ASS/SRT sidecars, and an end card. Rendering is local and usually takes 1.5-2.5x the video runtime.',
    parameters: {
      project: { type: 'string', required: true, description: 'Project id.' },
      parts: {
        type: 'array', items: { type: 'string' },
        description: 'Part ids, exact titles, or 1-based numbers. Omit to render every authored part.',
      },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: text(value) }],
    },
    async execute(args, exec) {
      const result = await service.render(args.project, args.parts, exec.signal)
      return json({
        ...result,
        parts: result.parts.map(part => ({
          ...part,
          videoPath: join(result.projectDir, 'renders', part.file),
          posterPath: join(result.projectDir, 'renders', (part.posterUrl.split('/').pop() ?? `${part.partId}.poster.jpg`).split('?')[0]!),
        })),
        note: 'Open StoryReel from the session header to watch the parts in the vertical player.',
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'story_video_list',
    description: 'List StoryReel projects with their part counts, render status, and total duration. Use it to recover a project id or check what is ready.',
    parameters: {},
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: text(value) }],
    },
    async execute() {
      return json({ root: service.root, projects: await service.list() })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'story_video_inspect',
    description: 'Read one StoryReel project: premise, per-part render status, scene list, captions, durations, and latest render urls.',
    parameters: {
      project: { type: 'string', required: true, description: 'Project id.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: text(value) }],
    },
    async execute(args) {
      const project = await service.detail(args.project)
      return json({
        projectId: project.id,
        title: project.title,
        premise: project.premise,
        directory: service.store.dirOf(project.id),
        parts: project.partViews,
      })
    },
  }))
}

