# StoryReel

[![ci](https://github.com/NoTimur/dsh-storyreel/actions/workflows/ci.yml/badge.svg)](https://github.com/NoTimur/dsh-storyreel/actions/workflows/ci.yml)

**Vertical story-video studio for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness).**
Write a short-form 2D series, render 9:16 MP4 parts with burned-in captions and a synthesized score, and watch every part inside DSH.

![The StoryReel studio inside DSH](docs/studio.png)

| A hook card | A dawn beat |
|---|---|
| ![Hook card](docs/frame-title.jpg) | ![Dawn beat](docs/frame-dawn.jpg) |

![StoryReel teaser](docs/teaser.gif)

**Watch the rendered pilot:** [14b-preview.mp4](docs/14b-preview.mp4) (1:13, 1080×1920, with voiceover).

StoryReel is built for the "what if…" story format that dominates short-form video: one impossible premise, one person the viewer follows, and a narrated emotional turn. The agent is the writer and director; StoryReel is the voice, the camera, and the screening room.

```
What if the whole city went dark?
└── Part 1 · 14B   73s
    Maya, 17, has one suitcase, one bus ticket,
    and one person she cannot leave behind.
```

## What you get

- **A protagonist-first toolset** — every project has a named character with a want, a fear, and a visual detail. The guide, tool schemas, and scene art all push the story toward that person. `hero` keeps their scarf (or coat, or bag) visible from scene to scene.
- **Voiceover** — per-scene `narration` is synthesized with an expressive Edge neural voice (`en-US-AvaNeural` by default), converted to the mix format, ducked under the score, and burned into the part. A local flite voice is the offline fallback. No API key.
- **A real 2D scene kit** — nine illustrated sets (night city, rooftop, apartment, candle close-up, protagonist portrait, rainy street, emergency corridor, dawn, abstract title space) with semantic props, palettes, camera moves, rain, fog, embers, and practical-light flicker.
- **Short-form typography** — word-by-word highlighted captions, full-frame hook cards, part badges, a watermark, an end card, and ASS/SRT sidecars.
- **A local score and sound design** — a procedural minor-key bed plus blackout drops, heartbeats, alarms, whooshes, risers, wind, and dawn chords. The voice is side-chain ducked against it.
- **In-DSH viewing** — a full-screen studio with a project library, a 9:16 player, part tabs, protagonist and voice chips, a storyboard, render progress, and downloads. Finished renders also appear as a playable card in the conversation.
- **Vertical delivery** — 1080×1920 H.264 + AAC, 30 fps, fast-start MP4, a poster, and per-part metadata. Every part is a separate post, exactly how the genre is published.

## Requirements

- DSH `>= 0.2.2-rc.1 < 0.3.0`
- Node.js `>= 22.19.0` (sharp ships prebuilt binaries for the common platforms)
- `ffmpeg` and `ffprobe` on `PATH`, built with `libx264` and `libass`:

```sh
ffmpeg -version
ffmpeg -filters | grep -E 'ass|zoompan|xfade'
```

No API key is required to render. Art, captions, score, sound design, and encoding run on your machine. The default neural voice uses Microsoft Edge's Read Aloud endpoint and needs network access; **narration text is sent to that endpoint** when Edge voice is enabled. Set `voice.provider: "flite"` for the bundled offline voice, or `"none"` for score-only.

## Install

### From a local checkout (recommended while developing)

```sh
git clone https://github.com/NoTimur/dsh-storyreel.git
cd dsh-storyreel
pnpm install          # builds lib/ through the prepare script
pnpm test

dsh plugin --profile web add "$PWD"
dsh web
```

Open the Web UI, create a session, and click **StoryReel** in the session header.

### From GitHub

```sh
dsh plugin --profile web add github:NoTimur/dsh-storyreel
```

A git install fetches source, so pnpm runs the package's `prepare` script and builds `lib/`. pnpm ≥ 10 will refuse that build until you allowlist the package. When it prints the package key, add it to the profile's `pnpm-workspace.yaml`:

```yaml
allowBuilds:
  dsh-storyreel: true
```

Then run the `add` again and restart `dsh web`. Only install code you trust: the build script runs at install time.

### Uninstall

```sh
dsh plugin --profile web remove dsh-storyreel
```

Your library stays on disk. Remove `$DSH_HOME/storyreel` if you also want to delete the projects.

## Make your first short

Ask the agent in a DSH session:

> Read `story_video_guide`, then create a one-part StoryReel called **What If the City Went Dark?** about Maya, 17, who has one bus ticket out of the city — and one person she cannot leave behind. Add voiceover and render Part 1 now.

The agent will call the tools. A typical sequence is:

```text
story_video_guide
story_video_create({
  title: "What If the City Went Dark?",
  premise: "At 9:41 PM, the city loses power. Maya, 17, has one bus ticket out — and one person she cannot leave behind.",
  protagonist: {
    name: "Maya", age: 17,
    want: "to leave the city for art school and never come back",
    fear: "becoming her mother, who stayed",
    detail: "red scarf"
  },
  voice: { provider: "auto", name: "en-US-AvaNeural", rate: 0.9 },
  parts: [{ title: "14B", hook: "One suitcase. One ticket. One last night." }],
  palette: "midnight",
  accent: "#E4572E",
  handle: "@storyreel"
})

story_video_write({
  project: "what-if-the-city-went-dark",
  part: "part-1",
  scenes: [
    { set: "abstract", title: { eyebrow: "A StoryReel short", text: "14B", subtitle: "The night Maya almost left." },
      narration: "This is the story of the night I almost left." },
    { set: "room", palette: "ember", props: ["hero", "suitcase", "plant", "mug"],
      captions: ["9:41 PM. One suitcase by the door.", "In the morning, Maya would be gone."],
      narration: "I had one suitcase, one bus ticket, and seventeen years of practice at leaving." },
    { set: "portrait", palette: "ember", props: ["hero"],
      captions: ["\"You packed.\"", "\"The bus leaves at six.\""],
      narration: "She looked up and said, \"You packed.\" I said, \"The bus leaves at six.\" She said, \"I know.\"" }
  ]
})

story_video_render({ project: "what-if-the-city-went-dark", parts: ["part-1"] })
```

Then click **StoryReel** in the session header, choose the series, and press play. When a render completes through a chat tool call, the conversation gets an inline vertical player with an **Open studio** button.

## The story format

The guide (`story_video_guide`) is available to the agent as a tool. The short version:

| Rule | Why |
|---|---|
| One protagonist with a want, a fear, and a stake | The viewer follows a person, not a premise. |
| 7–10 scenes per part, 50–75 seconds | One part is a complete emotional turn. |
| Every scene has 1–2 spoken narration sentences | The voice is the interior; the captions are the image. |
| Captions are 1–3 cards, 4–10 words each | Short enough to read in a glance. |
| Use `hero` in every protagonist scene | The scarf/coat is the thread the eye follows. |
| Alternate scale | Wide city → intimate room → portrait → dawn. |
| End on a concrete image | A choice, a cost, a light coming back on. |

### Scene vocabulary

**Sets:** `city`, `rooftop`, `room`, `candle`, `portrait`, `street`, `corridor`, `dawn`, `abstract`.

**Props (replace the set defaults):** `hero`, `person`, `mother`, `suitcase`, `moon`, `stars`, `rain`, `fog`, `embers`, `car`, `cat`, `plant`, `candle`, `mug`, `photo`, `hands`, `alarm`, `power-lines`, `antenna`, `water-tower`, `particles`, `plane`, `birds`, `sun`, `streetlamp`, `tv`.

**Narration:** every scene takes an optional `narration` string. If omitted, the captions (or the title card) are read aloud. Long lines extend the scene automatically so the narrator is never cut off.

**Palettes:** `midnight`, `noir`, `ember`, `cold`, `dawn`, `emergency`.

**Cameras:** `push-in`, `pull-out`, `pan-left`, `pan-right`, `drift-up`, `static`.

**FX:** `grain`, `flicker`, `rain`, `embers`, `fog`.

**Sound cues:** `blackout`, `heartbeat`, `flicker`, `whoosh`, `impact`, `alarm`, `riser`, `click`, `wind`, `dawn`.

A scene with a `title` becomes a full-frame card:

```ts
{
  set: "abstract",
  title: { eyebrow: "Part 2", text: "The Long Night", subtitle: "3:00 AM · No signal" },
  narration: "By three in the morning, the dark had a sound.",
  duration: 4
}
```

## The studio

The session-header **StoryReel** button opens the studio:

- **Series** — every project in the library, with a poster, part count, and ready count.
- **Stage** — a 9:16 player for the latest render, part tabs, render-all, and progress. The header shows the protagonist and the selected voice.
- **Storyboard** — every scene's set, duration, narration, and captions, plus voice provider/line count, render/re-render, and MP4/poster downloads.
- **Inline card** — a completed `story_video_render` call renders a compact player in chat.

The studio is a client plugin in the same package: the browser bundle talks to `/storyreel-api`, and the API is fenced by DSH's browser-session authentication.

## Output

One part produces this, inside the project's `renders/` directory:

```
part-1.mp4         1080×1920, 30 fps, H.264 High + AAC, fast-start
part-1.poster.jpg  720×1280 poster
part-1.ass         styled captions and title cards (libass)
part-1.srt         plain subtitle sidecar for uploads
```

The project directory also keeps `project.json` (the source of truth), `script.md` (a readable script with captions, narration, and status), and `voice/` (cached narration WAVs keyed by text and voice settings).

### Where projects live

By default: `$DSH_HOME/storyreel`. Override it in the profile layer:

```yaml
# $DSH_HOME/profiles/web/cordis.patch.yml
- id: storyreel
  config:
    root: /Volumes/Stories/storyreel
```

or set `DSH_STORYREEL_HOME` before launching DSH. Paths may start with `~`.

## How a part is rendered

1. The scene script is validated and normalized; scene ids, durations, palettes, camera moves, and the protagonist get stable defaults.
2. Each scene's narration line is synthesized with the selected voice, converted to 48 kHz stereo, and cached. A line that runs longer than its scene extends the scene instead of being cut off.
3. Each scene is painted as a 1080×1920 SVG, then rasterized once with sharp.
4. ffmpeg applies the camera move with `zoompan`, a per-palette grade, film grain, practical-light flicker, and dip/flash transitions.
5. Clips are concatenated with a generated end card.
6. A procedural WAV score is synthesized: drone, pads, pulse, and scene-timed sound design.
7. The narration is placed on the timeline, the score is side-chain ducked under it, and the two are mixed.
8. The cut is encoded with libx264; libass burns the positioned ASS captions using bundled Montserrat and Archivo Black, so typography is identical on every machine.
9. A poster and the ASS/SRT sidecars are written next to the MP4.

Art, captions, and the score are deterministic. Voice depends on the selected provider: Edge voice is fetched once and cached in the project, while flite is fully offline.

The screenshots and teaser above are frames from the one-part demo **What If the City Went Dark? — 14B** (1:13), generated by [`scripts/make-demo.ts`](scripts/make-demo.ts).

## Configuration

The bundle's patch inserts one host row:

```yaml
# cordis.patch.yml
- insert:
    - id: storyreel
      name: 'dsh-storyreel'
```

The host plugin registers the tools always, and the HTTP/studio face only when the host has `webServer` and `connection`. A headless profile therefore keeps the tools and simply has no browser surface.

Projects choose their voice at creation:

```ts
voice: {
  provider: "auto",        // auto | edge | flite | none
  name: "en-US-AvaNeural", // Edge voice, or slt/kal/awb/rms for flite
  rate: 0.92               // 0.7-1.2
}
```

`auto` tries Edge first, falls back to flite, and finally renders score-only with a warning in the studio. Existing projects can be changed by editing `project.json` or by recreating the project with `story_video_create`.

## HTTP API

The studio uses these same-origin routes; they are authenticated by DSH's browser cookie when the host composes `connection`:

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/storyreel-api/health` | Liveness and library root |
| `GET` | `/storyreel-api/projects` | Project summaries |
| `POST` | `/storyreel-api/projects` | Create a project (same shape as the tool) |
| `GET` | `/storyreel-api/projects/:id` | Full project + part views |
| `POST` | `/storyreel-api/projects/:id/render` | Start a render (`{ "parts": ["part-1"] }`, optional) |
| `GET`/`HEAD` | `/storyreel-api/media/:id/:file` | MP4, poster, ASS, SRT with Range support |

## Development

```sh
pnpm install
pnpm typecheck
pnpm test                 # store, ASS, SVG, audio, and voice-fallback tests
RUN_RENDER_TESTS=1 pnpm test   # adds a real 3-second ffmpeg smoke render

pnpm build                # lib/index.js + lib/client.js
pnpm demo                 # writes the 14B demo into $DSH_HOME/storyreel
pnpm demo render          # writes it and renders it with voiceover
```

Layout:

```
src/host/index.ts         plugin entry: root config, tools, optional web face
src/host/tools.ts         story_video_* tool definitions
src/host/store.ts         project.json validation and persistence
src/host/service.ts       library + render queue
src/host/render/svg.ts    the vector scene kit
src/host/render/ass.ts    captions, titles, end cards
src/host/render/audio.ts  procedural score and sound design
src/host/render/voice.ts  Edge/flite narration synthesis and cache
src/host/render/render.ts the ffmpeg pipeline
src/host/server.ts        authenticated API and Range streaming
src/client/               studio modal, header entry, inline render card
assets/fonts/             bundled Montserrat Bold + Archivo Black (OFL)
```

The client bundle follows DSH's closure-factory contract:

```js
window.__ModuleLoader__.load({ id: 'dsh-storyreel', factory: (require) => { ... } })
```

It externalizes React and React DOM to the DSH client runtime and contains no host code.

## Limitations

- The neural voice uses Microsoft Edge's unofficial Read Aloud service. It needs network access, sends the narration text to Microsoft, may change or rate-limit without notice, and is cached afterward. The offline flite fallback is intelligible but robotic; `voice.provider: "none"` renders score-only.
- One narrator per part. Dialogue between characters is performed by the same voice; the kit has no lip sync or multi-voice casting.
- The portrait set is a stylized silhouette, not a facial animation rig. Emotion comes from framing, voice, score, and the repeated visual detail.
- The art kit is intentionally graphic (silhouettes, practical light, negative space). It is not a general-purpose animation tool.
- Transitions are limited to cut, dip-to-black, and a white flash. The camera and sound carry the rest.
- Rendering is CPU-bound and single-part at a time; expect roughly 1.5–2.5× the video's runtime on a modern laptop (about 2–3 minutes for a 70-second part including voice synthesis and the final caption burn).

## License

MIT. Bundled fonts are licensed under the SIL Open Font License; see `assets/fonts/OFL-*.txt`.
