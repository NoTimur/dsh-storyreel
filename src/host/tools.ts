/** Model-facing StoryReel tools. */
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import {
  CAMERAS, PALETTES, SCENE_FX, SCENE_SETS, SFX, TRANSITIONS,
  type PaletteName, type SceneSpec,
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
        description: 'Illustration set. city = skyline from a rooftop, rooftop = figure on a ledge, room = interior window, candle = table close-up, street = rainy street, corridor = emergency hallway, dawn = hopeful sunrise, abstract = title/hook space.',
      },
      variant: {
        type: 'string' as const,
        description: 'Set-specific mood, e.g. normal, blackout, dawn, rain, emergency. Blackout removes most lit windows.',
      },
      props: {
        type: 'array' as const,
        items: { type: 'string' as const },
        description: 'Semantic props replacing the set defaults. Known: person, moon, stars, rain, fog, embers, car, cat, plant, candle, mug, photo, hands, alarm, power-lines, antenna, water-tower, particles, plane, birds, sun, streetlamp, tv.',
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

You are writing a vertical 9:16 short-form series. The viewer watches one part, then the next.

## Series shape
- One project = one "what if" promise. 3-6 parts, each 30-75 seconds.
- Every part opens with a hook you can say in one breath, then escalates, then ends on a cliffhanger.
- Part 1 plants the rule of the world. Part 2 turns the rule against the characters. Part 3 pays it off.
- Never recap the previous part for more than one line.

## Scene rhythm
- 4-8 scenes per part. One scene = one still image with camera movement, usually 4-8 seconds.
- Alternate scale: wide city, intimate room, close-up candle, wide dawn.
- Use \`title\` scenes for the hook, a midpoint reveal, and the final line.
- Captions are the script. 4-12 words per card, 1-3 cards per scene. Present tense. Concrete nouns.
- Bad: "The situation was very difficult for everyone involved."
- Good: "The elevator stops. Somewhere below, the city goes quiet."

## Sets
- city: skyline at night from a rooftop.
- rooftop: a figure sitting on a ledge above the city.
- room: an apartment window, sofa, candle, plant.
- candle: tabletop close-up, the most intimate set.
- street: rain, lamps, a car; use for outside action.
- corridor: emergency hallway; use for hospitals, stairs, evacuations.
- dawn: sunrise over the city; use sparingly for hope.
- abstract: negative space for titles, questions, and chapter cards.

## Props and variants
- Defaults already put a person, moon, stars, rain, or candle in the right place. Replace defaults only when you need a specific image.
- \`variant\`: "blackout" removes most lit windows; "dawn" turns the sky warm; "rain" adds rain.
- Use \`fx\`: ["flicker"] for failing power, ["embers"] for fire, ["grain"] for film texture.

## Sound
- \`sfx\`: blackout, heartbeat, flicker, whoosh, impact, alarm, riser, click, wind, dawn. One or two per part; the bed already carries the tension.

## Rendering
- Render one part at a time while iterating, then render all.
- The latest render of each part is available in the StoryReel studio inside DSH, with a vertical player and the full series.`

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
    description: 'Create a vertical story-video project: a "what if" premise, a series palette, and a part outline. Parts start empty; write each one with story_video_write.',
    parameters: {
      title: { type: 'string', required: true, description: 'Series title, e.g. "What If the City Went Dark?"' },
      premise: { type: 'string', required: true, description: 'One or two sentences describing the promise of the series.' },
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
        parts: args.parts.map(part => ({ title: part.title, ...part.hook === undefined ? {} : { hook: part.hook } })),
        ...args.palette === undefined ? {} : { palette: args.palette as PaletteName },
        ...args.accent === undefined ? {} : { accent: args.accent },
        ...args.handle === undefined ? {} : { handle: args.handle },
      })
      return json({
        projectId: result.project.id,
        title: result.project.title,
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
    description: 'Render one or more StoryReel parts to 1080x1920 MP4 (H.264 + AAC) with burned-in captions, synthesized score and sound design, a poster, ASS/SRT sidecars, and an end card that teases the next part. Rendering is local and can take about 30-60 seconds per part.',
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

