# StoryReel

[![ci](https://github.com/NoTimur/dsh-storyreel/actions/workflows/ci.yml/badge.svg)](https://github.com/NoTimur/dsh-storyreel/actions/workflows/ci.yml)

**Vertical story-video studio for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness).**
Write a short-form 2D series, render 9:16 MP4 parts with burned-in captions and a synthesized score, and watch every part inside DSH.

![The StoryReel studio inside DSH](docs/studio.png)

| A hook card | A dawn beat |
|---|---|
| ![Hook card](docs/frame-title.jpg) | ![Dawn beat](docs/frame-dawn.jpg) |

![StoryReel teaser](docs/teaser.gif)

StoryReel is built for the "what if…" story format that dominates short-form video: one impossible premise, split into 3–6 parts, each ending on a cliffhanger. The agent is the writer and director; StoryReel is the renderer and the screening room.

```
What if the whole city went dark?
├── Part 1 · The First Hour     60s  →  the lights die, a hum begins underground
├── Part 2 · The Long Night     49s  →  neighbours, generators, coordinates on a car radio
└── Part 3 · The First Light    41s  →  dawn returns… with one extra tower on the skyline
```

## What you get

- **A story-first toolset** — create a series, write one part at a time, render all parts. The agent gets `story_video_create`, `story_video_write`, `story_video_render`, `story_video_list`, and `story_video_inspect`.
- **A real 2D scene kit** — eight illustrated sets (night city, rooftop, apartment, candle close-up, rainy street, emergency corridor, dawn, abstract title space) with semantic props, palettes, camera moves, rain, fog, embers, and practical-light flicker.
- **Short-form typography** — word-by-word highlighted captions, full-frame hook cards, part badges, a watermark, an end card that teases the next part, and ASS/SRT sidecars.
- **A local score and sound design** — a procedural minor-key bed plus blackout drops, heartbeats, alarms, whooshes, risers, wind, and dawn chords. No sample pack, no licence, no network.
- **In-DSH viewing** — a full-screen studio with a project library, a 9:16 player, part tabs, a storyboard, render progress, and downloads. Finished renders also appear as a playable card in the conversation.
- **Vertical delivery** — 1080×1920 H.264 + AAC, 30 fps, fast-start MP4, a poster, and per-part metadata. Every part is a separate post, exactly how the genre is published.

## Requirements

- DSH `>= 0.2.2-rc.1 < 0.3.0`
- Node.js `>= 22.19.0` (sharp ships prebuilt binaries for the common platforms)
- `ffmpeg` and `ffprobe` on `PATH`, built with `libx264` and `libass`:

```sh
ffmpeg -version
ffmpeg -filters | grep -E 'ass|zoompan|xfade'
```

No API key is required to render: all art, captions, score, and encoding run on your machine.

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

## Make your first series

Ask the agent in a DSH session:

> Read `story_video_guide`, then create a 3-part StoryReel called **What If the City Went Dark?** — a 2D story series about the first 12 hours after the power grid fails. Keep each part under 60 seconds. Write Part 1 now.

The agent will call the tools. A typical sequence is:

```text
story_video_guide
story_video_create({
  title: "What If the City Went Dark?",
  premise: "At 9:41 PM, every light in the city goes out. By dawn, the blackout is the least strange thing that happened.",
  parts: [
    { title: "The First Hour", hook: "At 9:41 PM, every light goes out at once." },
    { title: "The Long Night", hook: "By 3 AM, the blackout has a voice." },
    { title: "The First Light", hook: "At dawn, the city comes back — but not the same." }
  ],
  palette: "midnight",
  accent: "#FFB347",
  handle: "@storyreel"
})

story_video_write({
  project: "what-if-the-city-went-dark",
  part: "part-1",
  scenes: [
    { set: "abstract", title: { eyebrow: "What if", text: "The Whole City Went Dark?", subtitle: "Part 1 · The First Hour" }, duration: 4 },
    { set: "city", variant: "normal", props: ["moon", "stars", "person", "power-lines"],
      captions: ["9:41 PM. The city is loud, awake, and certain.", "Then the hum stops."],
      sfx: ["blackout"] },
    { set: "room", palette: "ember", props: ["person", "candle", "plant"],
      captions: ["In apartment 14B, a candle becomes the whole world."] }
  ]
})

story_video_render({ project: "what-if-the-city-went-dark", parts: ["part-1"] })
```

Then click **StoryReel** in the session header, choose the series, and press play. When a render completes through a chat tool call, the conversation gets an inline vertical player with an **Open studio** button.

## The story format

The guide (`story_video_guide`) is available to the agent as a tool. The short version:

| Rule | Why |
|---|---|
| One "what if" per project, 3–6 parts | A series is a promise the viewer returns for. |
| 30–75 seconds per part | Short enough to loop, long enough to escalate. |
| 4–8 scenes per part | One still image + camera move = one beat. |
| 1–3 caption cards per scene, 4–12 words each | Captions are the script. Present tense, concrete nouns. |
| End every part on a turn | The end card names the next part automatically. |
| Alternate scale | Wide city → intimate room → close-up candle → wide dawn. |

### Scene vocabulary

**Sets:** `city`, `rooftop`, `room`, `candle`, `street`, `corridor`, `dawn`, `abstract`.

**Props (replace the set defaults):** `person`, `moon`, `stars`, `rain`, `fog`, `embers`, `car`, `cat`, `plant`, `candle`, `mug`, `photo`, `hands`, `alarm`, `power-lines`, `antenna`, `water-tower`, `particles`, `plane`, `birds`, `sun`, `streetlamp`, `tv`.

**Palettes:** `midnight`, `noir`, `ember`, `cold`, `dawn`, `emergency`.

**Cameras:** `push-in`, `pull-out`, `pan-left`, `pan-right`, `drift-up`, `static`.

**FX:** `grain`, `flicker`, `rain`, `embers`, `fog`.

**Sound cues:** `blackout`, `heartbeat`, `flicker`, `whoosh`, `impact`, `alarm`, `riser`, `click`, `wind`, `dawn`.

A scene with a `title` becomes a full-frame card:

```ts
{
  set: "abstract",
  title: { eyebrow: "Part 2", text: "The Long Night", subtitle: "3:00 AM · No signal" },
  duration: 4
}
```

## The studio

The session-header **StoryReel** button opens the studio:

- **Series** — every project in the library, with a poster, part count, and ready count.
- **Stage** — a 9:16 player for the latest render, part tabs, render-all, and progress.
- **Storyboard** — every scene's set, duration, and captions, plus render/re-render and MP4/poster downloads.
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

The project directory also keeps `project.json` (the source of truth) and `script.md` (a readable script with captions and status).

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

1. The scene script is validated and normalized; scene ids, durations, palettes, and camera moves get stable defaults.
2. Each scene is painted as a 1080×1920 SVG, then rasterized once with sharp.
3. ffmpeg applies the camera move with `zoompan`, a per-palette grade, film grain, practical-light flicker, and dip/flash transitions.
4. Clips are concatenated with a generated end card.
5. A procedural WAV score is synthesized: drone, pads, pulse, and scene-timed sound design.
6. The cut is encoded with libx264; libass burns the positioned ASS captions using bundled Montserrat and Archivo Black, so typography is identical on every machine.
7. A poster and the ASS/SRT sidecars are written next to the MP4.

Everything is local and deterministic: the same story renders the same video on macOS, Linux, and Windows.

The screenshots and teaser above are frames from the demo series **What If the City Went Dark?** (3 parts, 2:39), generated by [`scripts/make-demo.ts`](scripts/make-demo.ts).

## Configuration

The bundle's patch inserts one host row:

```yaml
# cordis.patch.yml
- insert:
    - id: storyreel
      name: 'dsh-storyreel'
```

The host plugin registers the tools always, and the HTTP/studio face only when the host has `webServer` and `connection`. A headless profile therefore keeps the tools and simply has no browser surface.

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
pnpm test                 # store, ASS, SVG, and audio tests
RUN_RENDER_TESTS=1 pnpm test   # adds a real 3-second ffmpeg smoke render

pnpm build                # lib/index.js + lib/client.js
pnpm demo                 # writes a sample project into $DSH_HOME/storyreel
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

- No synthetic voiceover yet. The format is caption-led with score and sound design; narration audio can be added as a future provider. This is deliberate: a bad TTS voice is worse than no voice.
- The art kit is intentionally graphic (silhouettes, practical light, negative space). It is not a general-purpose animation tool.
- Transitions are limited to cut, dip-to-black, and a white flash. The camera and sound carry the rest.
- Rendering is CPU-bound and single-part at a time; expect roughly 1–1.5× the video's runtime on a modern laptop (about 60–90 seconds for a one-minute part).

## License

MIT. Bundled fonts are licensed under the SIL Open Font License; see `assets/fonts/OFL-*.txt`.
