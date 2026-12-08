// src/host/index.ts
import { homedir } from "node:os";
import { join as join6 } from "node:path";

// src/host/server.ts
import { createReadStream } from "node:fs";
import { stat as stat2 } from "node:fs/promises";
import { extname } from "node:path";

// src/host/store.ts
import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

// src/shared/types.ts
var SCENE_SETS = [
  "city",
  "street",
  "room",
  "rooftop",
  "candle",
  "corridor",
  "dawn",
  "abstract",
  "portrait"
];
var PALETTES = ["midnight", "noir", "ember", "cold", "dawn", "emergency"];
var CAMERAS = ["push-in", "pull-out", "pan-left", "pan-right", "drift-up", "static"];
var SCENE_FX = ["grain", "flicker", "rain", "embers", "fog"];
var SFX = [
  "blackout",
  "heartbeat",
  "flicker",
  "whoosh",
  "impact",
  "alarm",
  "riser",
  "click",
  "wind",
  "dawn"
];
var TRANSITIONS = ["cut", "fade", "flash"];
var VOICE_PROVIDERS = ["auto", "edge", "flite", "none"];
var DEFAULT_VOICE = {
  provider: "auto",
  name: "en-US-AvaNeural",
  rate: 0.92
};

// src/host/store.ts
var ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
var HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;
var MAX_SCENES = 24;
var MAX_CAPTION = 180;
var MAX_PARTS = 12;
var MAX_SCENE_SECONDS = 15;
var MAX_PART_SECONDS = 180;
var StoryValidationError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "StoryValidationError";
  }
};
function slugify(input, fallback = "story") {
  const slug = input.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return ID_PATTERN.test(slug) ? slug : fallback;
}
function assertHex(value, field) {
  if (!HEX_PATTERN.test(value)) throw new StoryValidationError(`${field} must be a #RRGGBB colour, received "${value}"`);
  return value.toUpperCase();
}
function cleanText(value, field, max = 240) {
  const text2 = value.replace(/\s+/g, " ").trim();
  if (text2 === "") throw new StoryValidationError(`${field} must not be empty`);
  if (text2.length > max) throw new StoryValidationError(`${field} must be at most ${max} characters`);
  return text2;
}
function normalizeProtagonist(input) {
  if (typeof input !== "object" || input === null) throw new StoryValidationError("protagonist must be an object");
  const age = input.age === void 0 ? void 0 : Math.round(Number(input.age));
  if (age !== void 0 && (!Number.isFinite(age) || age < 4 || age > 120)) {
    throw new StoryValidationError("protagonist.age must be between 4 and 120");
  }
  return {
    name: cleanText(input.name, "protagonist.name", 80),
    ...age === void 0 ? {} : { age },
    want: cleanText(input.want, "protagonist.want", 220),
    fear: cleanText(input.fear, "protagonist.fear", 220),
    ...input.detail === void 0 ? {} : { detail: cleanText(input.detail, "protagonist.detail", 120) }
  };
}
function normalizeVoice(input) {
  const provider = enumValue(input?.provider, VOICE_PROVIDERS, "voice.provider", DEFAULT_VOICE.provider);
  const rate = input?.rate === void 0 ? DEFAULT_VOICE.rate : Number(input.rate);
  if (!Number.isFinite(rate) || rate < 0.7 || rate > 1.2) {
    throw new StoryValidationError("voice.rate must be between 0.7 and 1.2");
  }
  return {
    provider,
    name: cleanText(input?.name ?? DEFAULT_VOICE.name, "voice.name", 80),
    rate: Math.round(rate * 100) / 100
  };
}
function enumValue(value, allowed, field, fallback) {
  if (value === void 0) return fallback;
  if (!allowed.includes(value)) {
    throw new StoryValidationError(`${field} must be one of: ${allowed.join(", ")} (received "${value}")`);
  }
  return value;
}
function uniqueId(base, used, fallback) {
  const seed = ID_PATTERN.test(base) ? base : fallback;
  let id = seed;
  let n = 2;
  while (used.has(id)) {
    id = `${seed}-${n}`;
    n += 1;
  }
  used.add(id);
  return id;
}
function captionSeconds(caption) {
  const words = caption.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(6, Math.max(1.8, 1.1 + words * 0.38));
}
function normalizeScene(input, index, palette, used) {
  if (typeof input !== "object" || input === null) throw new StoryValidationError(`scenes[${index}] must be an object`);
  const set = enumValue(input.set, SCENE_SETS, `scenes[${index}].set`, "abstract");
  if (input.set === void 0) throw new StoryValidationError(`scenes[${index}].set is required`);
  const scenePalette = enumValue(input.palette, PALETTES, `scenes[${index}].palette`, palette);
  const camera = enumValue(input.camera, CAMERAS, `scenes[${index}].camera`, "push-in");
  for (const fx of input.fx ?? []) {
    if (!SCENE_FX.includes(fx)) {
      throw new StoryValidationError(`scenes[${index}].fx contains unknown effect "${fx}" (allowed: ${SCENE_FX.join(", ")})`);
    }
  }
  for (const cue2 of input.sfx ?? []) {
    if (!SFX.includes(cue2)) {
      throw new StoryValidationError(`scenes[${index}].sfx contains unknown cue "${cue2}" (allowed: ${SFX.join(", ")})`);
    }
  }
  const captions = (input.captions ?? []).map((caption, i) => cleanText(caption, `scenes[${index}].captions[${i}]`, MAX_CAPTION));
  const narration = input.narration === void 0 ? void 0 : cleanText(input.narration, `scenes[${index}].narration`, 500);
  const title = input.title === void 0 ? void 0 : {
    ...input.title.eyebrow === void 0 ? {} : { eyebrow: cleanText(input.title.eyebrow, `scenes[${index}].title.eyebrow`, 40) },
    text: cleanText(input.title.text, `scenes[${index}].title.text`, 80),
    ...input.title.subtitle === void 0 ? {} : { subtitle: cleanText(input.title.subtitle, `scenes[${index}].title.subtitle`, 120) }
  };
  if (captions.length === 0 && title === void 0) {
    throw new StoryValidationError(`scenes[${index}] needs captions or a title card`);
  }
  const derived = title !== void 0 ? 3.4 : captions.reduce((total, caption) => total + captionSeconds(caption), 0);
  const duration = Math.min(MAX_SCENE_SECONDS, Math.max(1.6, input.duration ?? derived));
  const id = uniqueId(
    slugify(input.id ?? title?.text ?? captions[0] ?? `scene-${index + 1}`, `scene-${index + 1}`),
    used,
    `scene-${index + 1}`
  );
  return {
    id,
    duration: Math.round(duration * 10) / 10,
    set,
    ...input.variant === void 0 ? {} : { variant: cleanText(input.variant, `scenes[${index}].variant`, 40) },
    ...input.props === void 0 ? {} : {
      props: input.props.map((prop, i) => cleanText(prop, `scenes[${index}].props[${i}]`, 40).toLowerCase())
    },
    palette: scenePalette,
    camera,
    fx: [...new Set(input.fx ?? [])],
    captions,
    ...narration === void 0 ? {} : { narration },
    ...title === void 0 ? {} : { title },
    sfx: [...new Set(input.sfx ?? [])],
    transition: enumValue(input.transition, TRANSITIONS, `scenes[${index}].transition`, index === 0 ? "fade" : "cut")
  };
}
function normalizePart(input, index, palette, used) {
  const title = cleanText(input.title, `parts[${index}].title`, 100);
  if (!Array.isArray(input.scenes) || input.scenes.length === 0) {
    throw new StoryValidationError(`part "${title}" needs at least one scene`);
  }
  if (input.scenes.length > MAX_SCENES) {
    throw new StoryValidationError(`part "${title}" has ${input.scenes.length} scenes; the limit is ${MAX_SCENES}`);
  }
  const sceneIds = /* @__PURE__ */ new Set();
  const scenes = input.scenes.map((scene, sceneIndex) => normalizeScene(scene, sceneIndex, palette, sceneIds));
  const total = scenes.reduce((sum, scene) => sum + scene.duration, 0);
  if (total > MAX_PART_SECONDS) {
    throw new StoryValidationError(`part "${title}" runs ${total.toFixed(1)}s; keep one part under ${MAX_PART_SECONDS}s`);
  }
  return {
    id: uniqueId(slugify(input.id ?? title, `part-${index + 1}`), used, `part-${index + 1}`),
    title,
    ...input.hook === void 0 ? {} : { hook: cleanText(input.hook, `parts[${index}].hook`, 140) },
    scenes,
    status: "draft",
    duration: Math.round(total * 10) / 10
  };
}
async function uniqueProjectId(root, title) {
  const base = slugify(title);
  let id = base;
  let n = 2;
  while (existsSync(join(root, id))) {
    id = `${base}-${n}`;
    n += 1;
  }
  return id;
}
var StoryStore = class {
  constructor(root) {
    this.root = root;
  }
  root;
  /** Create a new project from a title, premise, and part outline. */
  async create(spec) {
    const title = cleanText(spec.title, "title", 100);
    const premise = cleanText(spec.premise, "premise", 400);
    const protagonist = normalizeProtagonist(spec.protagonist);
    const voice = normalizeVoice(spec.voice);
    if (!Array.isArray(spec.parts) || spec.parts.length === 0) {
      throw new StoryValidationError("parts must contain at least one planned part");
    }
    if (spec.parts.length > MAX_PARTS) throw new StoryValidationError(`parts is limited to ${MAX_PARTS} entries`);
    const palette = enumValue(spec.palette, PALETTES, "palette", "midnight");
    const accent = assertHex(spec.accent ?? "#FFB347", "accent");
    const handle = cleanText(spec.handle ?? "@storyreel", "handle", 40);
    await mkdir(this.root, { recursive: true });
    const id = await uniqueProjectId(this.root, title);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const used = /* @__PURE__ */ new Set();
    const project = {
      version: 1,
      id,
      title,
      premise,
      protagonist,
      voice,
      palette,
      accent,
      handle,
      createdAt: now,
      updatedAt: now,
      width: 1080,
      height: 1920,
      fps: 30,
      parts: spec.parts.map((part, index) => ({
        id: uniqueId(slugify(part.id ?? part.title, `part-${index + 1}`), used, `part-${index + 1}`),
        title: cleanText(part.title, `parts[${index}].title`, 100),
        ...part.hook === void 0 ? {} : { hook: cleanText(part.hook, `parts[${index}].hook`, 140) },
        scenes: [],
        status: "draft",
        duration: 0
      }))
    };
    await this.save(project);
    return this.detail(project);
  }
  /** Replace one part's script, preserving every other part. */
  async writePart(projectId, partRef, spec) {
    const project = await this.get(projectId);
    const index = findPartIndex(project, partRef);
    if (index === -1) {
      throw new StoryValidationError(
        `part "${partRef}" does not exist. Available parts: ${project.parts.map((part2, i) => `${i + 1}. ${part2.title} (${part2.id})`).join("; ")}`
      );
    }
    const used = new Set(project.parts.filter((_, i) => i !== index).map((part2) => part2.id));
    const part = normalizePart(spec, index, project.palette, used);
    project.parts[index] = part;
    await this.save(project);
    return { project: this.detail(project), part };
  }
  /** Load a project by id. */
  async get(projectId) {
    assertProjectId(projectId);
    const file = join(this.root, projectId, "project.json");
    let raw;
    try {
      raw = await readFile(file, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") throw new StoryValidationError(`project "${projectId}" does not exist`);
      throw error;
    }
    const project = JSON.parse(raw);
    project.protagonist ??= { name: "The protagonist", want: "To get through the night.", fear: "Losing what matters." };
    project.voice ??= { ...DEFAULT_VOICE };
    project.parts = project.parts.map((part) => ({
      ...part,
      scenes: part.scenes.map((scene) => scene.narration === void 0 ? scene : { ...scene, narration: scene.narration })
    }));
    return project;
  }
  /** Persist one project and rewrite its human-readable script. */
  async save(project) {
    assertProjectId(project.id);
    project.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const dir = join(this.root, project.id);
    await mkdir(dir, { recursive: true });
    await writeAtomic(join(dir, "project.json"), `${JSON.stringify(project, null, 2)}
`);
    await writeFile(join(dir, "script.md"), renderScript(project), "utf8");
  }
  /** Set render status on a part. */
  async setPartStatus(projectId, partId, status, update = {}) {
    const project = await this.get(projectId);
    const part = project.parts.find((candidate) => candidate.id === partId);
    if (part === void 0) throw new StoryValidationError(`part "${partId}" does not exist`);
    part.status = status;
    if (update.error === void 0) delete part.error;
    else part.error = update.error;
    if (update.progress === void 0) delete part.progress;
    else part.progress = Math.max(0, Math.min(100, Math.round(update.progress)));
    if (update.stage === void 0) delete part.stage;
    else part.stage = update.stage;
    if (update.render !== void 0) part.render = update.render;
    await this.save(project);
    return project;
  }
  /** List every readable project, newest first. */
  async list() {
    let names;
    try {
      names = await readdir(this.root);
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
    const rows = [];
    for (const name2 of names) {
      if (!ID_PATTERN.test(name2)) continue;
      try {
        const project = await this.get(name2);
        const ready = project.parts.filter((part) => part.render !== void 0);
        rows.push({
          id: project.id,
          title: project.title,
          premise: project.premise,
          protagonistName: project.protagonist.name,
          ...project.protagonist.age === void 0 ? {} : { protagonistAge: project.protagonist.age },
          voice: project.voice,
          palette: project.palette,
          accent: project.accent,
          partCount: project.parts.length,
          readyCount: ready.length,
          totalSeconds: Math.round(project.parts.reduce((sum, part) => sum + part.duration, 0)),
          updatedAt: project.updatedAt,
          ...ready[0]?.render === void 0 ? {} : { posterUrl: `/storyreel-api/media/${project.id}/${ready[0].render.poster}?v=${encodeURIComponent(ready[0].render.id)}` }
        });
      } catch {
      }
    }
    return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  /** Reset renders a previous process left in flight; called once at activation. */
  async recoverInterrupted() {
    const summaries = await this.list();
    let recovered = 0;
    for (const summary of summaries) {
      const project = await this.get(summary.id);
      let changed = false;
      for (const part of project.parts) {
        if (part.status !== "rendering") continue;
        part.status = "draft";
        part.error = "Render interrupted by a restart. Render the part again.";
        delete part.progress;
        delete part.stage;
        changed = true;
        recovered += 1;
      }
      if (changed) await this.save(project);
    }
    return recovered;
  }
  /** Public project detail with browser-facing URLs. */
  async detailById(projectId) {
    return this.detail(await this.get(projectId));
  }
  /** Decorate a project for the API and studio. */
  detail(project) {
    return { ...project, partViews: project.parts.map((part) => partView(project.id, part)) };
  }
  /** Absolute project directory. */
  dirOf(projectId) {
    assertProjectId(projectId);
    return join(this.root, projectId);
  }
};
function findPartIndex(project, ref) {
  const trimmed = ref.trim();
  const direct = project.parts.findIndex((part) => part.id === trimmed || part.title === trimmed);
  if (direct !== -1) return direct;
  const numeric = Number(trimmed);
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= project.parts.length) return numeric - 1;
  return -1;
}
function assertProjectId(id) {
  if (!ID_PATTERN.test(id)) throw new StoryValidationError(`invalid project id "${id}"`);
}
async function writeAtomic(file, content) {
  const temporary = `${file}.tmp-${process.pid}-${randomUUID()}`;
  await writeFile(temporary, content, "utf8");
  await rename(temporary, file);
}
function partView(projectId, part) {
  return {
    id: part.id,
    title: part.title,
    ...part.hook === void 0 ? {} : { hook: part.hook },
    status: part.status,
    duration: part.duration,
    scenes: part.scenes.map((scene) => ({
      id: scene.id,
      duration: scene.duration,
      set: scene.set,
      captions: scene.captions,
      ...scene.narration === void 0 ? {} : { narration: scene.narration },
      ...scene.title === void 0 ? {} : { title: scene.title }
    })),
    ...part.render?.voice === void 0 ? {} : { voice: part.render.voice },
    ...part.render === void 0 ? {} : {
      videoUrl: `/storyreel-api/media/${projectId}/${part.render.file}?v=${encodeURIComponent(part.render.id)}`,
      posterUrl: `/storyreel-api/media/${projectId}/${part.render.poster}?v=${encodeURIComponent(part.render.id)}`,
      bytes: part.render.bytes
    },
    ...part.error === void 0 ? {} : { error: part.error },
    ...part.progress === void 0 ? {} : { progress: part.progress },
    ...part.stage === void 0 ? {} : { stage: part.stage }
  };
}
function renderScript(project) {
  const lines = [
    `# ${project.title}`,
    "",
    `> ${project.premise}`,
    "",
    `**Protagonist:** ${project.protagonist.name}${project.protagonist.age === void 0 ? "" : `, ${project.protagonist.age}`} \u2014 wants ${project.protagonist.want}; fears ${project.protagonist.fear}.`,
    "",
    `- Voice: ${project.voice.provider} \xB7 ${project.voice.name} \xB7 ${project.voice.rate}x`,
    `- Palette: ${project.palette}`,
    `- Accent: ${project.accent}`,
    `- Format: ${project.width}x${project.height} @ ${project.fps}fps`,
    ""
  ];
  project.parts.forEach((part, index) => {
    lines.push(`## ${index + 1}. ${part.title}`, "");
    if (part.hook !== void 0) lines.push(`**${part.hook}**`, "");
    lines.push(`Status: ${part.status} \xB7 ${part.duration.toFixed(1)}s`, "");
    part.scenes.forEach((scene, sceneIndex) => {
      lines.push(`### ${sceneIndex + 1}. ${scene.set} \u2014 ${scene.duration.toFixed(1)}s`, "");
      if (scene.title !== void 0) {
        lines.push(`**${scene.title.eyebrow ?? ""} ${scene.title.text}**`.trim(), "");
        if (scene.title.subtitle !== void 0) lines.push(scene.title.subtitle, "");
      }
      if (scene.narration !== void 0) lines.push(`> ${scene.narration}`, "");
      for (const caption of scene.captions) lines.push(`- ${caption}`);
      lines.push("");
    });
  });
  return `${lines.join("\n").trimEnd()}
`;
}

// src/host/server.ts
var MAX_BODY = 1e6;
var MEDIA_TYPES = {
  ".mp4": "video/mp4",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".ass": "text/plain; charset=utf-8",
  ".srt": "text/plain; charset=utf-8"
};
function json(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(body);
}
function fail(res, status, message) {
  json(res, status, { error: message });
}
async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.byteLength;
    if (size > MAX_BODY) throw new Error("request body is too large");
    chunks.push(buffer);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function decodePathPart(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new Error("invalid path encoding");
  }
}
async function serveMedia(req, res, service, projectId, file) {
  const path = service.mediaPath(projectId, file);
  let info;
  try {
    info = await stat2(path);
  } catch {
    fail(res, 404, "media not found");
    return;
  }
  if (!info.isFile()) {
    fail(res, 404, "media not found");
    return;
  }
  const type = MEDIA_TYPES[extname(file).toLowerCase()] ?? "application/octet-stream";
  const headers = {
    "content-type": type,
    "accept-ranges": "bytes",
    "cache-control": "no-cache",
    "x-content-type-options": "nosniff"
  };
  const range = req.headers.range;
  if (range !== void 0) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
    if (match === null) {
      res.writeHead(416, { "content-range": `bytes */${info.size}` });
      res.end();
      return;
    }
    const start = match[1] === "" ? Math.max(0, info.size - Number(match[2])) : Number(match[1]);
    const end = match[1] === "" || match[2] === "" ? info.size - 1 : Math.min(Number(match[2]), info.size - 1);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= info.size) {
      res.writeHead(416, { "content-range": `bytes */${info.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      ...headers,
      "content-range": `bytes ${start}-${end}/${info.size}`,
      "content-length": end - start + 1
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(path, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...headers, "content-length": info.size });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(path).pipe(res);
}
function createStoryApi(ctx, service) {
  const connection = ctx.get("connection");
  return async (req, res) => {
    try {
      const rejection = connection?.requestRejection?.({ headers: req.headers });
      if (rejection !== void 0) {
        fail(res, rejection, "DSH authentication required");
        return;
      }
      if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "POST") {
        fail(res, 405, "method not allowed");
        return;
      }
      const url = new URL(req.url ?? "/", "http://storyreel.invalid");
      const path = url.pathname.startsWith("/storyreel-api") ? url.pathname.slice("/storyreel-api".length) || "/" : url.pathname;
      const segments = path.split("/").filter(Boolean).map(decodePathPart);
      if (segments.length === 1 && segments[0] === "health") {
        json(res, 200, { ok: true, root: service.root });
        return;
      }
      if (segments.length === 1 && segments[0] === "projects" && (req.method === "GET" || req.method === "HEAD")) {
        json(res, 200, { root: service.root, projects: await service.list() });
        return;
      }
      if (segments.length === 1 && segments[0] === "projects" && req.method === "POST") {
        const body = await readJson(req);
        if (typeof body !== "object" || body === null) throw new StoryValidationError("body must be a JSON object");
        const spec = body;
        if (typeof spec.title !== "string" || typeof spec.premise !== "string" || !Array.isArray(spec.parts)) {
          throw new StoryValidationError("title, premise, and parts are required");
        }
        if (typeof spec.protagonist !== "object" || spec.protagonist === null) {
          throw new StoryValidationError("protagonist is required");
        }
        const created = await service.create({
          title: spec.title,
          premise: spec.premise,
          protagonist: spec.protagonist,
          ...typeof spec.voice === "object" && spec.voice !== null ? { voice: spec.voice } : {},
          parts: spec.parts,
          ...typeof spec.palette === "string" ? { palette: spec.palette } : {},
          ...typeof spec.accent === "string" ? { accent: spec.accent } : {},
          ...typeof spec.handle === "string" ? { handle: spec.handle } : {}
        });
        json(res, 201, { project: created.project, directory: created.dir });
        return;
      }
      if (segments.length === 2 && segments[0] === "projects" && (req.method === "GET" || req.method === "HEAD")) {
        json(res, 200, await service.detail(segments[1]));
        return;
      }
      if (segments.length === 3 && segments[0] === "projects" && segments[2] === "render" && req.method === "POST") {
        const body = await readJson(req);
        const record = typeof body === "object" && body !== null ? body : {};
        const parts = Array.isArray(record.parts) ? record.parts.filter((part) => typeof part === "string") : void 0;
        void service.render(segments[1], parts).catch((error) => {
          ctx.logger?.warn?.("StoryReel render failed", error);
        });
        json(res, 202, { accepted: true, projectId: segments[1] });
        return;
      }
      if (segments.length >= 3 && segments[0] === "media") {
        const projectId = segments[1];
        const file = segments.slice(2).join("/");
        await serveMedia(req, res, service, projectId, file);
        return;
      }
      fail(res, 404, "not found");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const status = error instanceof StoryValidationError ? 400 : message.includes("too large") ? 413 : 500;
      if (status === 500) ctx.logger?.warn?.("StoryReel API error", error);
      if (!res.headersSent) fail(res, status, message);
      else res.end();
    }
  };
}

// src/host/service.ts
import { join as join4, resolve as resolve2 } from "node:path";

// src/host/render/render.ts
import { existsSync as existsSync2 } from "node:fs";
import { mkdir as mkdir3, rm as rm2, writeFile as writeFile4 } from "node:fs/promises";
import { dirname, join as join3, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// src/host/render/ass.ts
var ACCENT_FALLBACK = "#FFB347";
function assTime(seconds) {
  const total = Math.max(0, seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor(total % 3600 / 60);
  const s = Math.floor(total % 60);
  const cs = Math.round((total - Math.floor(total)) * 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(Math.min(99, cs)).padStart(2, "0")}`;
}
function assColor(hex) {
  const value = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : ACCENT_FALLBACK;
  const r = value.slice(1, 3);
  const g = value.slice(3, 5);
  const b = value.slice(5, 7);
  return `&H00${b}${g}${r}&`.toUpperCase();
}
function escapeText(text2) {
  return text2.replace(/\\/g, "\\\\").replace(/\{/g, "(").replace(/\}/g, ")").replace(/\r?\n/g, " ");
}
function wrap(text2, maxChars, maxLines) {
  const words = text2.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line === "" ? word : `${line} ${word}`;
    if (candidate.length <= maxChars || line === "") {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line !== "") lines.push(line);
  if (lines.length === 0) lines.push(text2);
  if (lines.length > maxLines) {
    const folded = lines.slice(0, maxLines - 1);
    folded.push(lines.slice(maxLines - 1).join(" "));
    return folded;
  }
  return lines;
}
function layoutCaption(text2) {
  const length = text2.length;
  const fontSize = length <= 26 ? 76 : length <= 44 ? 68 : length <= 70 ? 60 : length <= 100 ? 52 : 46;
  const chars = Math.max(10, Math.floor(860 / (fontSize * 0.58)));
  return { fontSize, lines: wrap(text2, chars, 3) };
}
function layoutTitle(text2) {
  const length = text2.length;
  const fontSize = length <= 14 ? 132 : length <= 26 ? 110 : length <= 42 ? 88 : 72;
  const chars = Math.max(8, Math.floor(900 / (fontSize * 0.62)));
  return { fontSize, lines: wrap(text2, chars, 3) };
}
function highlightWords(lines, activeWord, accent) {
  let index = 0;
  const rendered = lines.map((line) => line.split(" ").map((word) => {
    const isActive = index === activeWord;
    index += 1;
    return isActive ? `{\\c${assColor(accent)}\\b1}${escapeText(word)}{\\c&H00FFFFFF&}` : escapeText(word);
  }).join(" "));
  return rendered.join("\\N");
}
function captionEvents(text2, start, end, style, accent) {
  const { fontSize, lines } = layoutCaption(text2);
  const words = text2.split(/\s+/).filter(Boolean);
  const weights = words.map((word) => Math.max(2, word.replace(/[^\p{L}\p{N}]/gu, "").length + 1));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const duration = Math.max(0.4, end - start);
  const events = [];
  let offset = 0;
  words.forEach((_word, wordIndex) => {
    const share = (weights[wordIndex] ?? 1) / total;
    const wordStart = start + duration * offset;
    offset += share;
    const wordEnd = wordIndex === words.length - 1 ? end : start + duration * offset;
    if (wordEnd - wordStart < 0.04) return;
    const body = `{\\fs${fontSize}}${highlightWords(lines, wordIndex, accent)}`;
    events.push(`Dialogue: 0,${assTime(wordStart)},${assTime(wordEnd)},${style},,0,0,0,,${body}`);
  });
  return events;
}
function titleEvents(scene, start, end) {
  const title = scene.title;
  if (title === void 0) return [];
  const events = [];
  const fade = "{\\fad(220,160)}";
  if (title.eyebrow !== void 0) {
    events.push(`Dialogue: 0,${assTime(start + 0.1)},${assTime(end - 0.1)},Eyebrow,,0,0,0,,${fade}{\\pos(540,720)}{\\fsp6}${escapeText(title.eyebrow.toUpperCase())}`);
  }
  const { fontSize, lines } = layoutTitle(title.text);
  const titleBody = lines.map((line) => escapeText(line)).join("\\N");
  events.push(`Dialogue: 0,${assTime(start + 0.15)},${assTime(end - 0.12)},Title,,0,0,0,,${fade}{\\pos(540,930)}{\\fs${fontSize}}{\\t(0,650,\\fscx102\\fscy102)}${titleBody}`);
  if (title.subtitle !== void 0) {
    events.push(`Dialogue: 0,${assTime(start + 0.32)},${assTime(end - 0.1)},Subtitle,,0,0,0,,${fade}{\\pos(540,1185)}${escapeText(title.subtitle)}`);
  }
  return events;
}
function buildAss(options) {
  const { project, partIndex, scenes, duration, endCard } = options;
  const accent = assColor(project.accent);
  const partCount = project.parts.length;
  const part = project.parts[partIndex];
  const lines = [
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "YCbCr Matrix: TV.709",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Caption,Montserrat,64,&H00FFFFFF,&H00FFFFFF,&H000A0A12,&H90000000,1,0,0,0,100,100,0,0,1,5,3,2,100,100,270,1`,
    `Style: CaptionAccent,Montserrat,64,${accent},${accent},&H000A0A12,&H90000000,1,0,0,0,100,100,0,0,1,5,3,2,100,100,270,1`,
    `Style: Title,Archivo Black,110,&H00FFFFFF,&H00FFFFFF,&H000A0A12,&H90000000,0,0,0,0,100,100,0,0,1,6,4,5,70,70,0,1`,
    `Style: Subtitle,Montserrat,46,&H00F2F2F2,&H00F2F2F2,&H000A0A12,&H90000000,0,0,0,0,100,100,0,0,1,4,2,5,100,100,0,1`,
    `Style: Eyebrow,Montserrat,34,${accent},${accent},&H000A0A12,&H90000000,1,0,0,0,100,100,8,0,1,3,1,5,60,60,0,1`,
    `Style: PartBadge,Montserrat,30,${accent},${accent},&H000A0A12,&H90000000,1,0,0,0,100,100,3,0,1,3,1,8,60,60,96,1`,
    `Style: Handle,Montserrat,28,&H00D8D8D8,&H00D8D8D8,&H000A0A12,&H90000000,0,0,0,0,100,100,1,0,1,2,2,9,72,72,104,1`,
    `Style: EndTitle,Archivo Black,96,&H00FFFFFF,&H00FFFFFF,&H000A0A12,&H90000000,0,0,0,0,100,100,0,0,1,6,3,5,80,80,0,1`,
    `Style: EndSub,Montserrat,44,&H00F2F2F2,&H00F2F2F2,&H000A0A12,&H90000000,0,0,0,0,100,100,0,0,1,4,2,5,90,90,0,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"
  ];
  if (part !== void 0) {
    const badgeText = partCount === 1 ? `PART ${partIndex + 1}` : `PART ${partIndex + 1} / ${partCount}`;
    const badge = `{\\fad(360,360)}{\\fsp3}${badgeText}`;
    lines.push(`Dialogue: 1,${assTime(0)},${assTime(duration)},PartBadge,,0,0,0,,${badge}`);
    lines.push(`Dialogue: 1,${assTime(0.4)},${assTime(duration)},Handle,,0,0,0,,{\\fad(400,400)}${escapeText(project.handle)}`);
  }
  for (const { scene, start, duration: sceneDuration } of scenes) {
    if (scene.title !== void 0) {
      lines.push(...titleEvents(scene, start, start + sceneDuration));
      continue;
    }
    const captions = scene.captions;
    if (captions.length === 0) continue;
    const weights = captions.map((caption) => Math.max(4, caption.split(/\s+/).length + 2));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const budget = Math.max(0.6, sceneDuration - 0.34);
    let offset = 0;
    captions.forEach((caption, index) => {
      const share = (weights[index] ?? 1) / total;
      const captionStart = start + 0.17 + budget * offset;
      offset += share;
      const captionEnd = index === captions.length - 1 ? start + 0.17 + budget : start + 0.17 + budget * offset;
      lines.push(...captionEvents(caption, captionStart, Math.max(captionStart + 0.45, captionEnd), "Caption", project.accent));
    });
  }
  if (endCard !== void 0) {
    const endStart = Math.max(duration - 2.8, duration - 3.2);
    lines.push(`Dialogue: 2,${assTime(endStart + 0.1)},${assTime(duration)},Eyebrow,,0,0,0,,{\\fad(300,240)}{\\pos(540,720)}{\\fsp8}${escapeText(endCard.eyebrow.toUpperCase())}`);
    lines.push(`Dialogue: 2,${assTime(endStart + 0.22)},${assTime(duration)},EndTitle,,0,0,0,,{\\fad(300,260)}{\\pos(540,930)}{\\fs${layoutTitle(endCard.title).fontSize}}${layoutTitle(endCard.title).lines.map(escapeText).join("\\N")}`);
    lines.push(`Dialogue: 2,${assTime(endStart + 0.45)},${assTime(duration)},EndSub,,0,0,0,,{\\fad(300,260)}{\\pos(540,1190)}${escapeText(endCard.subtitle)}`);
  }
  return `${lines.join("\n")}
`;
}

// src/host/render/audio.ts
import { writeFile as writeFile2 } from "node:fs/promises";
var SAMPLE_RATE = 48e3;
var TAU = Math.PI * 2;
function bufferFor(duration) {
  const length = Math.ceil(duration * SAMPLE_RATE);
  return { left: new Float32Array(length), right: new Float32Array(length) };
}
function addSample(buffer, index, value, pan) {
  if (index < 0 || index >= buffer.left.length) return;
  const left = Math.cos((pan + 1) * Math.PI / 4);
  const right = Math.sin((pan + 1) * Math.PI / 4);
  buffer.left[index] = (buffer.left[index] ?? 0) + value * left;
  buffer.right[index] = (buffer.right[index] ?? 0) + value * right;
}
function envelope(t, attack, release, duration) {
  if (t < 0 || t > duration) return 0;
  const inGain = attack <= 0 ? 1 : Math.min(1, t / attack);
  const outGain = release <= 0 ? 1 : Math.min(1, (duration - t) / release);
  return Math.max(0, Math.min(inGain, outGain));
}
function tone(buffer, start, duration, frequency, amplitude, options = {}) {
  const first = Math.max(0, Math.floor(start * SAMPLE_RATE));
  const last = Math.min(buffer.left.length, Math.ceil((start + duration) * SAMPLE_RATE));
  const attack = options.attack ?? 0.01;
  const release = options.release ?? Math.min(0.4, duration * 0.6);
  const pan = options.pan ?? 0;
  let phase = 0;
  for (let i = first; i < last; i += 1) {
    const t = (i - first) / SAMPLE_RATE;
    const progress = t / duration;
    const freq = options.sweepTo === void 0 ? frequency : frequency * Math.pow(options.sweepTo / frequency, Math.min(1, progress));
    phase += TAU * freq / SAMPLE_RATE;
    const gain = envelope(t, attack, release, duration);
    let sample = Math.sin(phase);
    if (options.harmonics !== void 0) sample += Math.sin(phase * 2) * options.harmonics;
    addSample(buffer, i, sample * amplitude * gain, pan);
  }
}
function noise(buffer, start, duration, amplitude, options = {}) {
  const first = Math.max(0, Math.floor(start * SAMPLE_RATE));
  const last = Math.min(buffer.left.length, Math.ceil((start + duration) * SAMPLE_RATE));
  const attack = options.attack ?? 0.01;
  const release = options.release ?? Math.min(0.5, duration * 0.7);
  const cutoffFrom = options.cutoffFrom ?? 1200;
  const cutoffTo = options.cutoffTo ?? cutoffFrom;
  const pan = options.pan ?? 0;
  let low = 0;
  let seed = (options.seed ?? 1) >>> 0;
  for (let i = first; i < last; i += 1) {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    const white = seed / 4294967296 * 2 - 1;
    const t = (i - first) / SAMPLE_RATE;
    const progress = t / duration;
    const cutoff = cutoffFrom * Math.pow(cutoffTo / cutoffFrom, Math.min(1, progress));
    const alpha = Math.min(0.98, Math.max(0.01, TAU * cutoff / SAMPLE_RATE));
    low += alpha * (white - low);
    addSample(buffer, i, low * amplitude * envelope(t, attack, release, duration), pan);
  }
}
function heartbeat(buffer, start, amplitude) {
  tone(buffer, start, 0.42, 62, amplitude, { attack: 6e-3, release: 0.4, sweepTo: 38, harmonics: 0.25 });
  tone(buffer, start + 0.24, 0.34, 54, amplitude * 0.62, { attack: 6e-3, release: 0.32, sweepTo: 34 });
}
function cue(buffer, sfx, start) {
  switch (sfx) {
    case "blackout":
      tone(buffer, start, 1.6, 92, 0.38, { attack: 5e-3, release: 1.5, sweepTo: 24, harmonics: 0.4 });
      noise(buffer, start, 0.5, 0.2, { attack: 2e-3, release: 0.48, cutoffFrom: 3400, cutoffTo: 200, seed: start * 1e3 + 7 });
      tone(buffer, start, 0.22, 180, 0.12, { attack: 2e-3, release: 0.2, sweepTo: 60 });
      break;
    case "flicker":
      for (let i = 0; i < 4; i += 1) {
        noise(buffer, start + i * 0.085, 0.045, 0.16, { attack: 2e-3, release: 0.04, cutoffFrom: 7e3, cutoffTo: 2e3, seed: 11 + i });
        tone(buffer, start + i * 0.085, 0.035, 1900, 0.05, { attack: 1e-3, release: 0.03 });
      }
      break;
    case "whoosh":
      noise(buffer, start, 0.95, 0.24, { attack: 0.16, release: 0.6, cutoffFrom: 300, cutoffTo: 6e3, pan: -0.3 });
      noise(buffer, start + 0.08, 0.8, 0.12, { attack: 0.1, release: 0.6, cutoffFrom: 500, cutoffTo: 3e3, pan: 0.35 });
      break;
    case "impact":
      tone(buffer, start, 1.1, 78, 0.42, { attack: 3e-3, release: 1.05, sweepTo: 26, harmonics: 0.5 });
      noise(buffer, start, 0.35, 0.2, { attack: 2e-3, release: 0.33, cutoffFrom: 2600, cutoffTo: 120 });
      break;
    case "alarm":
      for (let i = 0; i < 6; i += 1) {
        tone(buffer, start + i * 0.42, 0.2, i % 2 === 0 ? 880 : 660, 0.055, { attack: 0.01, release: 0.06, pan: 0.15 });
      }
      break;
    case "riser":
      noise(buffer, start, 2.4, 0.2, { attack: 1.9, release: 0.35, cutoffFrom: 220, cutoffTo: 7200 });
      tone(buffer, start, 2.4, 90, 0.12, { attack: 1.8, release: 0.4, sweepTo: 180 });
      break;
    case "click":
      noise(buffer, start, 0.06, 0.18, { attack: 1e-3, release: 0.055, cutoffFrom: 9e3, cutoffTo: 4e3 });
      tone(buffer, start, 0.05, 2400, 0.05, { attack: 1e-3, release: 0.045 });
      break;
    case "wind":
      noise(buffer, start, 3.2, 0.14, { attack: 1.1, release: 1.4, cutoffFrom: 280, cutoffTo: 900, pan: -0.25 });
      noise(buffer, start + 0.4, 2.6, 0.08, { attack: 0.8, release: 1.2, cutoffFrom: 500, cutoffTo: 340, pan: 0.3 });
      break;
    case "dawn":
      tone(buffer, start, 4.2, 146.83, 0.12, { attack: 1.4, release: 2.4, harmonics: 0.2 });
      tone(buffer, start + 0.1, 4.2, 220, 0.08, { attack: 1.6, release: 2.2 });
      tone(buffer, start + 0.2, 4.2, 293.66, 0.06, { attack: 1.8, release: 2 });
      break;
    case "heartbeat":
      heartbeat(buffer, start, 0.26);
      break;
  }
}
var CHORDS = [
  [146.83, 174.61, 220],
  [116.54, 146.83, 174.61],
  [130.81, 164.81, 196],
  [98, 123.47, 146.83]
];
function worldTone(palette) {
  switch (palette) {
    case "dawn":
      return { root: 73.42, pulse: 0.2, pad: 2.4, noise: 0.35 };
    case "ember":
      return { root: 65.41, pulse: 1, pad: 1.2, noise: 1 };
    case "cold":
      return { root: 55, pulse: 0.7, pad: 1.6, noise: 0.9 };
    case "emergency":
      return { root: 61.74, pulse: 1.3, pad: 0.7, noise: 1.2 };
    case "noir":
      return { root: 58.27, pulse: 0.8, pad: 1.1, noise: 0.8 };
    default:
      return { root: 73.42, pulse: 0.9, pad: 1.3, noise: 0.85 };
  }
}
function renderSoundBed(options) {
  const duration = Math.max(1, options.duration);
  const buffer = bufferFor(duration);
  const toneWorld = worldTone(options.palette);
  const root = toneWorld.root;
  const length = buffer.left.length;
  noise(buffer, 0, duration, 0.028 * toneWorld.noise, { attack: 0.8, release: 0.8, cutoffFrom: 160, cutoffTo: 120, pan: -0.1, seed: 41 });
  noise(buffer, 0, duration, 0.016 * toneWorld.noise, { attack: 1.2, release: 1.2, cutoffFrom: 900, cutoffTo: 500, pan: 0.25, seed: 73 });
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    const swell = 0.55 + 0.45 * Math.sin(t * 0.12);
    const value = Math.sin(TAU * root * t) * 0.055 * swell + Math.sin(TAU * root * 1.5 * t + 0.4) * 0.03 * swell + Math.sin(TAU * root * 0.5 * t) * 0.02;
    addSample(buffer, i, value, Math.sin(t * 0.05) * 0.3);
  }
  const chordLength = 8;
  const chordCount = Math.ceil(duration / chordLength);
  for (let chordIndex = 0; chordIndex < chordCount; chordIndex += 1) {
    const start = chordIndex * chordLength;
    const chord = CHORDS[chordIndex % CHORDS.length] ?? CHORDS[0];
    const resolving = options.resolve && chordIndex === chordCount - 1;
    for (const [voice, frequency] of chord.entries()) {
      tone(buffer, start, Math.min(chordLength + 1.6, duration - start), frequency, 0.038 * toneWorld.pad, {
        attack: 2.2,
        release: 2.4,
        pan: (voice - 1) * 0.35,
        harmonics: 0.12
      });
      tone(buffer, start, Math.min(chordLength + 1.6, duration - start), frequency * 2, 0.012 * toneWorld.pad, {
        attack: 3.2,
        release: 2.6,
        pan: (1 - voice) * 0.4
      });
    }
    if (resolving) {
      tone(buffer, start, Math.min(6, duration - start), root * 4, 0.03, { attack: 2.4, release: 3.2 });
    }
  }
  const beat = 1.35 / Math.max(0.5, toneWorld.pulse);
  for (let time = 1.2; time < duration - 1.6; time += beat) {
    if (options.palette === "dawn") break;
    tone(buffer, time, 0.5, 54, 0.035 * toneWorld.pulse, { attack: 0.01, release: 0.46, sweepTo: 36 });
  }
  for (const cueItem of options.cues) {
    for (const sfx of cueItem.sfx) cue(buffer, sfx, cueItem.time);
  }
  const fade = 0.9;
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    const gain = Math.min(1, t / fade) * Math.min(1, Math.max(0, duration - t) / fade);
    buffer.left[i] = (buffer.left[i] ?? 0) * gain;
    buffer.right[i] = (buffer.right[i] ?? 0) * gain;
  }
  return wav(buffer);
}
function wav(buffer) {
  const frames = buffer.left.length;
  const dataSize = frames * 4;
  const output = Buffer.alloc(44 + dataSize);
  output.write("RIFF", 0, "ascii");
  output.writeUInt32LE(36 + dataSize, 4);
  output.write("WAVE", 8, "ascii");
  output.write("fmt ", 12, "ascii");
  output.writeUInt32LE(16, 16);
  output.writeUInt16LE(1, 20);
  output.writeUInt16LE(2, 22);
  output.writeUInt32LE(SAMPLE_RATE, 24);
  output.writeUInt32LE(SAMPLE_RATE * 4, 28);
  output.writeUInt16LE(4, 32);
  output.writeUInt16LE(16, 34);
  output.write("data", 36, "ascii");
  output.writeUInt32LE(dataSize, 40);
  let peak = 0;
  for (let i = 0; i < frames; i += 1) {
    peak = Math.max(peak, Math.abs(buffer.left[i] ?? 0), Math.abs(buffer.right[i] ?? 0));
  }
  const gain = peak > 1e-3 ? 0.72 / peak : 1;
  for (let i = 0; i < frames; i += 1) {
    const left = Math.max(-1, Math.min(1, (buffer.left[i] ?? 0) * gain));
    const right = Math.max(-1, Math.min(1, (buffer.right[i] ?? 0) * gain));
    output.writeInt16LE(Math.round(left * 32767), 44 + i * 4);
    output.writeInt16LE(Math.round(right * 32767), 46 + i * 4);
  }
  return output;
}

// src/host/render/voice.ts
import { createHash } from "node:crypto";
import { mkdir as mkdir2, rm, writeFile as writeFile3 } from "node:fs/promises";
import { join as join2 } from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

// src/host/render/ffmpeg.ts
import { spawn } from "node:child_process";
async function ffmpeg(args, options = {}) {
  await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], options);
}
async function ffprobe(args, options = {}) {
  return run("ffprobe", ["-hide_banner", "-loglevel", "error", "-v", "error", ...args], options);
}
async function run(command, args, options) {
  return new Promise((resolve3, reject) => {
    if (options.signal?.aborted === true) {
      reject(new Error("render cancelled"));
      return;
    }
    const child = spawn(command, args, {
      cwd: options.cwd,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout = (stdout + chunk).slice(-2e4);
    });
    child.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk).slice(-2e4);
    });
    const abort = () => {
      child.kill("SIGKILL");
    };
    options.signal?.addEventListener("abort", abort, { once: true });
    child.on("error", (error) => {
      options.signal?.removeEventListener("abort", abort);
      reject(new Error(`${command} could not start: ${error.message}`));
    });
    child.on("close", (code) => {
      options.signal?.removeEventListener("abort", abort);
      if (options.signal?.aborted === true) {
        reject(new Error("render cancelled"));
        return;
      }
      if (code === 0) {
        resolve3(stdout);
        return;
      }
      const detail = stderr.trim().split("\n").slice(-8).join("\n");
      reject(new Error(`${command} exited with ${code ?? "no code"}${detail === "" ? "" : `:
${detail}`}`));
    });
  });
}
async function assertFfmpeg() {
  try {
    await run("ffmpeg", ["-version"], {});
  } catch {
    throw new Error("StoryReel needs ffmpeg with libx264 and libass on PATH. Install ffmpeg and try again.");
  }
}

// src/host/render/voice.ts
var VOICE_SAMPLE_RATE = 48e3;
var EDGE_TIMEOUT_MS = 1e4;
function hashText(value) {
  return createHash("sha1").update(value).digest("hex").slice(0, 20);
}
function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
async function probeDuration(file) {
  const output = await ffprobe([
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=nw=1:nk=1",
    file
  ]);
  const duration = Number.parseFloat(output.trim());
  if (!Number.isFinite(duration) || duration <= 0) throw new Error(`voiceover has no duration: ${file}`);
  return Math.round(duration * 100) / 100;
}
function joinSentences(parts) {
  const kept = parts.map((part) => part?.trim() ?? "").filter((part) => part !== "");
  return kept.map((part, index) => {
    const needsStop = index < kept.length - 1 && !/[.!?]$/.test(part);
    return needsStop ? `${part}.` : part;
  }).join(" ");
}
function narrationForScene(scene) {
  if (scene.narration !== void 0 && scene.narration.trim() !== "") return scene.narration;
  if (scene.title !== void 0) return joinSentences([scene.title.text, scene.title.subtitle]);
  return scene.captions.length === 0 ? void 0 : joinSentences(scene.captions);
}
async function edgeLine(text2, target, voiceName, rate, signal) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: EDGE_TIMEOUT_MS, synthesisTimeoutMs: 45e3 });
  const temporary = `${target}.webm`;
  try {
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS);
    const { audioStream } = await tts.toStream(escapeXml(text2), { rate, pitch: "+0Hz" });
    const chunks = [];
    await new Promise((resolve3, reject) => {
      let settled = false;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        if (error === void 0) resolve3();
        else reject(error);
      };
      audioStream.on("data", (chunk) => chunks.push(chunk));
      audioStream.on("end", () => finish());
      audioStream.on("close", () => finish());
      audioStream.on("error", (error) => finish(error instanceof Error ? error : new Error(String(error))));
      signal?.addEventListener("abort", () => {
        tts.close();
        finish(new Error("render cancelled"));
      }, { once: true });
    });
    if (chunks.length === 0) throw new Error("Edge returned an empty voiceover stream");
    await writeFile3(temporary, Buffer.concat(chunks));
    await ffmpeg(["-i", temporary, "-ar", String(VOICE_SAMPLE_RATE), "-ac", "2", "-c:a", "pcm_s16le", target], { signal });
  } finally {
    tts.close();
    await rm(temporary, { force: true }).catch(() => void 0);
  }
}
async function fliteLine(text2, target, voiceName, signal) {
  const textFile = `${target}.txt`;
  const voice = ["slt", "kal", "awb", "rms"].includes(voiceName) ? voiceName : "slt";
  try {
    await writeFile3(textFile, text2, "utf8");
    await ffmpeg([
      "-f",
      "lavfi",
      "-i",
      `flite=textfile=${textFile}:voice=${voice}`,
      "-ar",
      String(VOICE_SAMPLE_RATE),
      "-ac",
      "2",
      "-c:a",
      "pcm_s16le",
      target
    ], { signal });
  } finally {
    await rm(textFile, { force: true }).catch(() => void 0);
  }
}
async function prepareNarration(project, part, projectDir, signal, onProgress) {
  const settings = project.voice;
  if (settings.provider === "none") {
    return { clips: /* @__PURE__ */ new Map(), voice: { provider: "none", lines: 0 } };
  }
  const scenes = part.scenes.filter((scene) => narrationForScene(scene) !== void 0);
  if (scenes.length === 0) {
    return { clips: /* @__PURE__ */ new Map(), voice: { provider: "none", lines: 0 } };
  }
  const voiceDir = join2(projectDir, "voice");
  await mkdir2(voiceDir, { recursive: true });
  const clips = /* @__PURE__ */ new Map();
  const warnings = [];
  let usedProvider = "none";
  let edgeBlocked = settings.provider === "flite";
  let processed = 0;
  for (const scene of scenes) {
    if (signal?.aborted === true) throw new Error("render cancelled");
    const text2 = narrationForScene(scene);
    const cacheKey = hashText(`${settings.provider}/${settings.name}/${settings.rate}/${text2}`);
    const file = join2(voiceDir, `${cacheKey}.wav`);
    try {
      try {
        await probeDuration(file);
        usedProvider = usedProvider === "none" ? settings.provider === "flite" ? "flite" : "edge" : usedProvider;
      } catch {
        let synthesized = false;
        if (!edgeBlocked) {
          try {
            await edgeLine(text2, file, settings.name, settings.rate, signal);
            synthesized = true;
            usedProvider = "edge";
          } catch (error) {
            edgeBlocked = true;
            const message = error instanceof Error ? error.message : String(error);
            warnings.push(`Neural voice unavailable (${message.slice(0, 160)}); using local flite.`);
          }
        }
        if (!synthesized && settings.provider !== "edge") {
          try {
            await fliteLine(text2, file, settings.name, signal);
            usedProvider = "flite";
            synthesized = true;
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            warnings.push(`Local voice failed (${message.slice(0, 160)}).`);
          }
        } else if (!synthesized && settings.provider === "edge") {
          try {
            await fliteLine(text2, file, settings.name, signal);
            usedProvider = "flite";
            synthesized = true;
            warnings.push("Neural voice unavailable; used the local flite voice.");
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            warnings.push(`Voice failed (${message.slice(0, 160)}).`);
          }
        }
        if (!synthesized) continue;
      }
      const duration = await probeDuration(file);
      clips.set(scene.id, { sceneId: scene.id, file, text: text2, duration });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      warnings.push(`Voice line failed (${message.slice(0, 160)}).`);
    }
    processed += 1;
    await onProgress?.(processed, scenes.length);
  }
  const warning = [...new Set(warnings)].join(" ");
  return {
    clips,
    voice: {
      provider: usedProvider,
      ...usedProvider === "none" ? {} : { name: usedProvider === "flite" ? ["slt", "kal", "awb", "rms"].includes(settings.name) ? settings.name : "slt" : settings.name },
      lines: clips.size,
      ...warning === "" ? {} : { warning }
    }
  };
}

// src/host/render/palettes.ts
var midnight = {
  skyTop: "#01030a",
  skyMid: "#050d1f",
  skyBottom: "#12294a",
  glow: "#ff9a5a",
  accent: "#ffb347",
  ink: "#02040a",
  ink2: "#050a15",
  ink3: "#081224",
  ink4: "#0d1b31",
  haze: "#3b587c",
  window: "#ffd08a",
  windowDim: "#2a3b55",
  moon: "#f6ecd4",
  person: "#010206",
  floor: "#050a12",
  road: "#080d16",
  foliage: "#0a1a16"
};
var noir = {
  skyTop: "#020203",
  skyMid: "#0a0b10",
  skyBottom: "#1b1d26",
  glow: "#d7d9e2",
  accent: "#ff5a4a",
  ink: "#010102",
  ink2: "#05060a",
  ink3: "#0a0c12",
  ink4: "#12151d",
  haze: "#4a5060",
  window: "#e8d3a4",
  windowDim: "#242833",
  moon: "#e9e9ef",
  person: "#010102",
  floor: "#030406",
  road: "#05060a",
  foliage: "#0b0f0e"
};
var ember = {
  skyTop: "#0b0402",
  skyMid: "#220b05",
  skyBottom: "#54220b",
  glow: "#ff7a2f",
  accent: "#ffb347",
  ink: "#0d0402",
  ink2: "#160704",
  ink3: "#210b06",
  ink4: "#2f120a",
  haze: "#7a3a1e",
  window: "#ffc37a",
  windowDim: "#4a2a1c",
  moon: "#ffd9a8",
  person: "#080201",
  floor: "#120603",
  road: "#170805",
  foliage: "#1f1209"
};
var cold = {
  skyTop: "#01050a",
  skyMid: "#04121c",
  skyBottom: "#0c2d3d",
  glow: "#62d6ff",
  accent: "#7fe3ff",
  ink: "#010609",
  ink2: "#031018",
  ink3: "#061a25",
  ink4: "#0a2533",
  haze: "#2c5d73",
  window: "#c9f3ff",
  windowDim: "#173543",
  moon: "#e8fbff",
  person: "#010407",
  floor: "#031017",
  road: "#041118",
  foliage: "#08201f"
};
var dawn = {
  skyTop: "#211334",
  skyMid: "#6e2f4d",
  skyBottom: "#f0925e",
  glow: "#ffc27a",
  accent: "#ffd08a",
  ink: "#120a1a",
  ink2: "#1b0f25",
  ink3: "#2a1730",
  ink4: "#3a2038",
  haze: "#b46a72",
  window: "#ffe4b0",
  windowDim: "#5e3a48",
  moon: "#fff1cf",
  person: "#0d0612",
  floor: "#180d20",
  road: "#1c0f22",
  foliage: "#2a1a2c"
};
var emergency = {
  skyTop: "#030101",
  skyMid: "#0d0303",
  skyBottom: "#230707",
  glow: "#ff2b2b",
  accent: "#ff5b4a",
  ink: "#050101",
  ink2: "#0d0303",
  ink3: "#150404",
  ink4: "#210707",
  haze: "#6b1a1a",
  window: "#ff7b66",
  windowDim: "#3a1515",
  moon: "#ffb0a0",
  person: "#020101",
  floor: "#0a0202",
  road: "#0c0202",
  foliage: "#1a0707"
};
var PALETTE_MAP = {
  midnight,
  noir,
  ember,
  cold,
  dawn,
  emergency
};

// src/host/render/svg.ts
var WIDTH = 1080;
var HEIGHT = 1920;
var round = (value) => (Math.round(value * 10) / 10).toString();
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashSeed(text2) {
  let hash = 2166136261;
  for (let i = 0; i < text2.length; i += 1) {
    hash ^= text2.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
function between(rnd, min, max) {
  return min + rnd() * (max - min);
}
function glow(id, color, opacity = 0.55) {
  return `<radialGradient id="${id}" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/>
    <stop offset="0.45" stop-color="${color}" stop-opacity="${opacity * 0.35}"/>
    <stop offset="1" stop-color="${color}" stop-opacity="0"/>
  </radialGradient>`;
}
function linear(id, stops) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([offset, color, opacity]) => `<stop offset="${offset}" stop-color="${color}"${opacity === void 0 ? "" : ` stop-opacity="${opacity}"`}/>`).join("")}</linearGradient>`;
}
function sky(env) {
  const { p, w, h, rnd } = env;
  const parts = [];
  parts.push(`<rect width="${w}" height="${h}" fill="url(#sky)"/>`);
  parts.push(`<rect width="${w}" height="${h}" fill="url(#horizonGlow)"/>`);
  if (!env.day) {
    const count = 100;
    const stars = [];
    for (let i = 0; i < count; i += 1) {
      const x = between(rnd, 0, w);
      const y = between(rnd, 0, h * 0.62);
      const r = between(rnd, 0.5, 1.7);
      const o = between(rnd, 0.18, 0.8);
      stars.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${p.moon}" opacity="${round(o)}"/>`);
    }
    parts.push(`<g>${stars.join("")}</g>`);
    if (env.props.has("moon")) {
      const x = env.scene.set === "rooftop" ? 770 : 810;
      const y = env.scene.set === "rooftop" ? 330 : 300;
      const r = env.scene.set === "candle" ? 60 : 52;
      parts.push(`<circle cx="${x}" cy="${y}" r="${r * 4.6}" fill="url(#moonGlow)"/>`);
      parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${p.moon}" opacity="0.92"/>`);
      parts.push(`<circle cx="${x - r * 0.25}" cy="${y - r * 0.2}" r="${r * 0.16}" fill="${p.ink3}" opacity="0.18"/>`);
      parts.push(`<circle cx="${x + r * 0.3}" cy="${y + r * 0.28}" r="${r * 0.1}" fill="${p.ink3}" opacity="0.14"/>`);
    }
  }
  return parts.join("");
}
function atmosphere(env) {
  return `<rect y="${HEIGHT * 0.42}" width="${WIDTH}" height="${HEIGHT * 0.38}" fill="url(#haze)"/>
  <rect y="${HEIGHT * 0.68}" width="${WIDTH}" height="${HEIGHT * 0.32}" fill="url(#bottomFade)"/>`;
}
function skyline(env, options) {
  const { rnd, p, variant } = env;
  const parts = [];
  let x = -60;
  const spread = options.spread ?? 1;
  while (x < WIDTH + 80) {
    const width = between(rnd, 46, 128) * spread;
    const height = between(rnd, options.minHeight, options.maxHeight);
    const top = options.baseY - height;
    const notches = rnd();
    let path = `M${round(x)} ${round(options.baseY)} L${round(x)} ${round(top)}`;
    if (notches > 0.72) {
      const step = width * between(rnd, 0.25, 0.5);
      path += ` L${round(x + step)} ${round(top)} L${round(x + step)} ${round(top - between(rnd, 12, 46))} L${round(x + width)} ${round(top - between(rnd, 12, 46))} L${round(x + width)} ${round(options.baseY)} Z`;
    } else {
      path += ` L${round(x + width)} ${round(top)} L${round(x + width)} ${round(options.baseY)} Z`;
    }
    parts.push(`<path d="${path}" fill="${options.fill}" opacity="${options.opacity}"${options.windows ? ` stroke="${p.haze}" stroke-width="1.2" stroke-opacity="0.3"` : ""}/>`);
    if (notches > 0.86) {
      parts.push(`<rect x="${round(x + width * 0.5)}" y="${round(top - between(rnd, 40, 110))}" width="2" height="110" fill="${options.fill}" opacity="${options.opacity}"/>`);
      parts.push(`<circle cx="${round(x + width * 0.5)}" cy="${round(top - between(rnd, 40, 110))}" r="2.2" fill="${p.accent}" opacity="0.8"/>`);
    }
    if (options.windows && rnd() > 0.15) {
      const cols = Math.max(2, Math.floor(width / 18));
      const rows = Math.max(3, Math.floor(height / 26));
      const lit = variant === "normal" || variant === "dawn" ? 0.3 : variant === "blackout" ? 0.012 : 0.16;
      const win = [];
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          if (rnd() > lit) continue;
          const wx = x + 9 + c * ((width - 18) / cols);
          const wy = top + 16 + r * ((height - 26) / rows);
          const color = variant === "blackout" || variant === "emergency" ? rnd() > 0.5 ? "#ff4b3a" : p.window : p.window;
          win.push(`<rect x="${round(wx)}" y="${round(wy)}" width="4.4" height="6.2" fill="${color}" opacity="${round(between(rnd, 0.35, 0.95))}"/>`);
        }
      }
      parts.push(`<g>${win.join("")}</g>`);
    }
    x += width + between(rnd, 2, 12);
  }
  return `<g>${parts.join("")}</g>`;
}
function personStanding(x, y, scale, p, lean = 0, hero = false) {
  const body = `<path d="M-26 -122 C-37 -94 -40 -56 -35 -18 L-26 8 L-9 8 L-6 -24 L-3 92 L14 92 L16 -10 L22 92 L40 92 L38 -28 L44 8 L53 8 L55 -24 C57 -66 49 -102 30 -124 Z" fill="${p.person}"/>`;
  const head = `<circle cx="2" cy="-156" r="24" fill="${p.person}"/><path d="M-17 -146 C-8 -135 12 -135 20 -148 L20 -170 C8 -182 -12 -180 -20 -166 Z" fill="${p.person}"/>`;
  const scarf = hero ? `<path d="M-23 -134 C-12 -125 10 -125 23 -134 L19 -109 C7 -101 -7 -101 -19 -109 Z" fill="${p.accent}"/><path d="M11 -114 L23 -68 L7 -64 L-2 -110 Z" fill="${p.accent}" opacity="0.9"/>` : "";
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale}) rotate(${lean})">
    <g fill="${p.accent}" opacity="0.26" transform="translate(-2 -1)">
      <circle cx="2" cy="-156" r="24"/><path d="M-26 -122 C-37 -94 -40 -56 -35 -18 L-26 8 L-9 8 L-6 -24 L-3 92 L14 92 L16 -10 L22 92 L40 92 L38 -28 L44 8 L53 8 L55 -24 C57 -66 49 -102 30 -124 Z"/>
    </g>
    ${body}${scarf}${head}
  </g>`;
}
function personSitting(x, y, scale, p, hero = false) {
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})">
    <g fill="${p.accent}" opacity="0.24" transform="translate(-2 -2)">
      <circle cx="-4" cy="-108" r="23"/>
      <path d="M-26 -82 C-48 -62 -54 -18 -40 14 L-78 30 L-68 52 L-18 42 L8 30 L30 52 L44 36 L26 8 L18 -40 C10 -72 -6 -86 -26 -82 Z"/>
    </g>
    <circle cx="-4" cy="-108" r="23" fill="${p.person}"/>
    <path d="M-26 -82 C-48 -62 -54 -18 -40 14 L-78 30 L-68 52 L-18 42 L8 30 L30 52 L44 36 L26 8 L18 -40 C10 -72 -6 -86 -26 -82 Z" fill="${p.person}"/>
    <path d="M-36 -52 L-12 12 L-2 8 L-22 -58 Z" fill="${p.person}"/>
    ${hero ? `<path d="M-32 -93 C-18 -82 4 -82 22 -95 L19 -69 C4 -61 -12 -62 -25 -74 Z" fill="${p.accent}"/><path d="M12 -78 L24 -36 L8 -32 L-2 -73 Z" fill="${p.accent}" opacity="0.9"/>` : ""}
  </g>`;
}
function personLedge(x, y, scale, p, hero = false) {
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})">
    <g fill="${p.accent}" opacity="0.24" transform="translate(-2 -1)">
      <circle cx="0" cy="-118" r="24"/>
      <path d="M-30 -94 C-54 -78 -58 -30 -44 4 L-34 22 L-14 18 L-10 -18 L2 24 L50 24 L54 8 L30 -6 L26 -52 C18 -82 4 -98 -30 -94 Z"/>
    </g>
    <circle cx="0" cy="-118" r="24" fill="${p.person}"/>
    <path d="M-30 -94 C-54 -78 -58 -30 -44 4 L-34 22 L-14 18 L-10 -18 L2 24 L50 24 L54 8 L30 -6 L26 -52 C18 -82 4 -98 -30 -94 Z" fill="${p.person}"/>
    <path d="M-44 2 L-52 42 L-38 44 L-30 10 Z" fill="${p.person}"/>
    ${hero ? `<path d="M-25 -100 C-12 -91 6 -91 23 -102 L20 -78 C5 -69 -10 -70 -22 -82 Z" fill="${p.accent}"/><path d="M12 -84 L22 -48 L7 -44 L-2 -80 Z" fill="${p.accent}" opacity="0.9"/>` : ""}
  </g>`;
}
function cat(x, y, scale, p) {
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})" fill="${p.person}">
    <ellipse cx="0" cy="0" rx="36" ry="20"/>
    <circle cx="26" cy="-16" r="14"/>
    <path d="M16 -24 L12 -38 L22 -30 Z"/><path d="M33 -27 L38 -40 L41 -27 Z"/>
    <path d="M-34 -2 C-56 -6 -62 -26 -54 -38 C-50 -28 -48 -18 -32 -14 Z"/>
  </g>`;
}
function candle(x, y, scale, p) {
  const flame = `<ellipse cx="0" cy="-46" rx="8" ry="18" fill="#ffd9a0"/><ellipse cx="0" cy="-42" rx="4" ry="10" fill="#fff6dd"/>`;
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})">
    <circle cx="0" cy="-52" r="130" fill="url(#candleGlow)"/>
    <rect x="-11" y="-36" width="22" height="52" rx="4" fill="#e9dcc2"/>
    <rect x="-9" y="-34" width="7" height="46" rx="3" fill="#fff3d9" opacity="0.5"/>
    ${flame}
    <ellipse cx="0" cy="18" rx="34" ry="7" fill="${p.ink}" opacity="0.55"/>
  </g>`;
}
function mug(x, y, scale, p) {
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})" fill="${p.ink4}">
    <rect x="-22" y="-26" width="44" height="44" rx="7"/>
    <path d="M22 -16 C40 -16 40 8 22 8" stroke="${p.ink4}" stroke-width="7" fill="none"/>
    <ellipse cx="0" cy="-26" rx="22" ry="6" fill="${p.ink3}"/>
    <path d="M-8 -38 C-14 -52 -2 -56 -8 -70" stroke="${p.haze}" stroke-width="3" fill="none" opacity="0.35"/>
  </g>`;
}
function rooftop(env, person) {
  const { p } = env;
  const parts = [];
  parts.push(`<rect x="0" y="1580" width="${WIDTH}" height="340" fill="${p.ink}"/>`);
  parts.push(`<rect x="0" y="1570" width="${WIDTH}" height="12" fill="${p.ink4}"/>`);
  parts.push(`<g stroke="${p.ink4}" stroke-width="5" opacity="0.9">
    <line x1="0" y1="1450" x2="${WIDTH}" y2="1450"/>
    <line x1="0" y1="1512" x2="${WIDTH}" y2="1512"/>
    ${Array.from({ length: 10 }, (_, i) => `<line x1="${60 + i * 108}" y1="1440" x2="${60 + i * 108}" y2="1580"/>`).join("")}
  </g>`);
  parts.push(`<g fill="${p.ink2}">
    <rect x="70" y="1470" width="120" height="110" rx="4"/>
    <rect x="82" y="1482" width="42" height="10" fill="${p.ink4}"/>
    <rect x="140" y="1482" width="30" height="30" rx="15" fill="${p.ink4}"/>
    <rect x="850" y="1430" width="150" height="150" rx="6"/>
    <rect x="870" y="1450" width="110" height="12" fill="${p.ink4}"/>
  </g>`);
  if (env.props.has("water-tower")) {
    parts.push(`<g fill="${p.ink2}">
      <rect x="920" y="1180" width="80" height="250"/>
      <ellipse cx="960" cy="1180" rx="70" ry="22" fill="${p.ink3}"/>
      <rect x="900" y="1200" width="120" height="14" fill="${p.ink4}"/>
      <path d="M920 1430 L940 1580 M1000 1430 L980 1580" stroke="${p.ink4}" stroke-width="8"/>
    </g>`);
  }
  if (person) parts.push(personLedge(610, 1550, 1.1, p, env.props.has("hero")));
  if (env.props.has("cat")) parts.push(cat(400, 1585, 0.8, p));
  return parts.join("");
}
function cityLayers(env, baseY = 1430) {
  const { p } = env;
  return [
    skyline(env, { baseY: baseY - 180, minHeight: 180, maxHeight: 480, fill: p.ink3, opacity: 0.55, windows: false, seedOffset: 1, spread: 0.9 }),
    skyline(env, { baseY: baseY - 40, minHeight: 300, maxHeight: 760, fill: p.ink2, opacity: 0.82, windows: true, seedOffset: 2, spread: 0.75 }),
    skyline(env, { baseY: baseY + 120, minHeight: 380, maxHeight: 900, fill: p.ink, opacity: 0.95, windows: true, seedOffset: 3, spread: 0.55 }),
    `<rect y="${baseY - 200}" width="${WIDTH}" height="420" fill="url(#haze)"/>`
  ].join("");
}
function powerLines(env) {
  return `<g stroke="${env.p.ink}" stroke-width="4" opacity="0.9" fill="none">
    <path d="M-20 1150 C260 1210 760 1210 1120 1150"/>
    <path d="M-20 1190 C260 1250 760 1250 1120 1190"/>
    <path d="M120 1030 L120 1330 M960 1030 L960 1330"/>
  </g>`;
}
function cityScene(env) {
  const { p } = env;
  const isRooftop = env.scene.set === "rooftop";
  const parts = [sky(env), cityLayers(env, isRooftop ? 1380 : 1430)];
  if (env.props.has("plane")) {
    parts.push(`<g fill="${p.moon}" opacity="0.9"><circle cx="240" cy="330" r="3"/><rect x="238" y="332" width="20" height="1.5"/><circle cx="268" cy="338" r="1.6" opacity="0.6"/></g>`);
  }
  if (env.props.has("power-lines")) parts.push(powerLines(env));
  parts.push(atmosphere(env));
  if (env.variant === "blackout" || env.variant === "emergency") {
    parts.push(`<circle cx="150" cy="1460" r="22" fill="${p.accent}" opacity="0.15"/><circle cx="150" cy="1460" r="4" fill="${p.accent}"/>`);
    parts.push(`<circle cx="900" cy="1400" r="2" fill="#ff5b4a" opacity="0.8"/>`);
  }
  if (env.props.has("fog")) parts.push(`<rect y="1200" width="${WIDTH}" height="700" fill="url(#fog)"/>`);
  if (env.variant === "rain" || env.props.has("rain")) parts.push(rain(env));
  if (env.props.has("embers")) parts.push(particles(env, "#ffb347", 50));
  if (isRooftop) {
    parts.push(rooftop(env, env.props.has("person") || env.props.has("hero")));
  } else {
    parts.push(`<rect y="1640" width="${WIDTH}" height="280" fill="${p.ink}"/>`);
    parts.push(`<rect y="1632" width="${WIDTH}" height="10" fill="${p.ink4}" opacity="0.8"/>`);
    if (env.props.has("person") || env.props.has("hero")) parts.push(personStanding(760, 1630, 0.95, p, 0, env.props.has("hero")));
    if (env.props.has("cat")) parts.push(cat(350, 1650, 0.7, p));
  }
  return parts.join("");
}
function rain(env) {
  const drops = [];
  for (let i = 0; i < 90; i += 1) {
    const x = between(env.rnd, -100, WIDTH + 100);
    const y = between(env.rnd, 200, HEIGHT);
    const len = between(env.rnd, 40, 130);
    drops.push(`<line x1="${round(x)}" y1="${round(y)}" x2="${round(x - len * 0.32)}" y2="${round(y + len)}" stroke="${env.p.haze}" stroke-width="${round(between(env.rnd, 1, 2.4))}" opacity="${round(between(env.rnd, 0.08, 0.28))}"/>`);
  }
  return `<g>${drops.join("")}</g>`;
}
function particles(env, color, count) {
  const dots = [];
  for (let i = 0; i < count; i += 1) {
    const x = between(env.rnd, 0, WIDTH);
    const y = between(env.rnd, 250, 1550);
    const r = between(env.rnd, 1, 4);
    dots.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${color}" opacity="${round(between(env.rnd, 0.1, 0.6))}"/>`);
  }
  return `<g>${dots.join("")}</g>`;
}
function roomScene(env) {
  const { p } = env;
  const parts = [];
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink3}"/>`);
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#roomWall)"/>`);
  const wx = 150;
  const wy = 300;
  const ww = 780;
  const wh = 880;
  parts.push(`<g clip-path="url(#windowClip)"><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="${p.ink2}"/>${cityLayers(env, wy + wh - 40)}</g>`);
  parts.push(`<rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="none" stroke="${p.ink}" stroke-width="26"/>`);
  parts.push(`<line x1="${wx + ww / 2}" y1="${wy}" x2="${wx + ww / 2}" y2="${wy + wh}" stroke="${p.ink}" stroke-width="16"/>`);
  parts.push(`<line x1="${wx}" y1="${wy + wh * 0.58}" x2="${wx + ww}" y2="${wy + wh * 0.58}" stroke="${p.ink}" stroke-width="12"/>`);
  parts.push(`<path d="M150 1180 L930 1180 L1010 1460 L80 1460 Z" fill="url(#moonBeam)" opacity="0.32"/>`);
  parts.push(`<path d="M40 240 C120 460 100 940 20 1320 L180 1320 C205 900 215 500 180 240 Z" fill="${p.ink2}"/>`);
  parts.push(`<path d="M1040 240 C960 460 980 940 1060 1320 L900 1320 C875 900 865 500 900 240 Z" fill="${p.ink2}"/>`);
  parts.push(`<rect x="${wx - 50}" y="${wy + wh}" width="${ww + 100}" height="26" fill="${p.ink4}"/>`);
  parts.push(`<rect y="1290" width="${WIDTH}" height="630" fill="${p.floor}"/>`);
  parts.push(`<rect y="1270" width="${WIDTH}" height="24" fill="${p.ink4}"/>`);
  parts.push(`<ellipse cx="560" cy="1690" rx="430" ry="150" fill="${p.ink2}" opacity="0.9"/>`);
  parts.push(`<g transform="translate(640 1180)"><rect width="380" height="180" rx="24" fill="${p.ink2}"/><rect x="20" y="30" width="340" height="70" rx="18" fill="${p.ink3}"/><rect x="-20" y="150" width="420" height="70" rx="16" fill="${p.ink2}"/></g>`);
  parts.push(`<g transform="translate(110 1290)"><rect width="430" height="34" rx="8" fill="${p.ink4}"/><rect x="50" y="34" width="20" height="130" fill="${p.ink3}"/><rect x="360" y="34" width="20" height="130" fill="${p.ink3}"/></g>`);
  if (env.props.has("plant")) {
    parts.push(`<g fill="${p.foliage}"><path d="M120 1240 C80 1150 100 1060 150 1030 C150 1110 150 1170 120 1240 Z"/><path d="M140 1240 C120 1140 160 1050 210 1040 C190 1110 180 1180 140 1240 Z"/><path d="M110 1240 C60 1200 40 1130 60 1080 C100 1140 130 1190 110 1240 Z"/></g>
    <path d="M70 1240 L180 1240 L168 1340 L82 1340 Z" fill="${p.ink4}"/>`);
  }
  if (env.props.has("tv")) {
    parts.push(`<rect x="760" y="760" width="210" height="120" rx="8" fill="${p.ink}"/><rect x="768" y="768" width="194" height="104" rx="4" fill="${p.windowDim}" opacity="0.9"/>
    <rect x="768" y="768" width="194" height="104" rx="4" fill="url(#tvNoise)" opacity="0.25"/>`);
  }
  parts.push(`<ellipse cx="360" cy="1370" rx="260" ry="190" fill="url(#candleGlow)" opacity="0.75"/>`);
  if (env.props.has("suitcase")) {
    parts.push(`<g transform="translate(80 1340) rotate(-4)"><rect width="168" height="108" rx="12" fill="${p.ink4}" stroke="${p.accent}" stroke-opacity="0.4" stroke-width="2"/><rect x="60" y="-18" width="48" height="20" rx="7" fill="${p.ink3}"/><rect x="18" y="30" width="132" height="4" fill="${p.ink2}"/><rect x="18" y="70" width="60" height="8" rx="4" fill="${p.accent}" opacity="0.5"/></g>`);
  }
  if (env.props.has("person") || env.props.has("hero")) parts.push(personSitting(800, 1335, 1.02, p, env.props.has("hero")));
  if (env.props.has("candle")) parts.push(candle(360, 1360, 1.35, p));
  if (env.props.has("mug")) parts.push(mug(470, 1385, 0.75, p));
  if (env.props.has("cat")) parts.push(cat(250, 1440, 0.7, p));
  if (env.props.has("rain")) parts.push(rain(env));
  parts.push(atmosphere(env));
  if (env.props.has("embers")) parts.push(particles(env, "#ffb347", 30));
  return parts.join("");
}
function streetScene(env) {
  const { p } = env;
  const blackout = env.variant === "blackout" || env.variant === "emergency";
  const parts = [sky(env)];
  parts.push(skyline(env, { baseY: 1180, minHeight: 280, maxHeight: 760, fill: p.ink2, opacity: 0.96, windows: true, seedOffset: 8, spread: 0.82 }));
  parts.push(`<rect y="1120" width="${WIDTH}" height="280" fill="url(#haze)"/>`);
  parts.push(`<rect y="1310" width="${WIDTH}" height="170" fill="${p.ink3}"/>`);
  parts.push(`<rect y="1302" width="${WIDTH}" height="10" fill="${p.ink4}"/>`);
  parts.push(`<rect y="1472" width="${WIDTH}" height="14" fill="${p.ink4}"/>`);
  parts.push(`<rect y="1486" width="${WIDTH}" height="434" fill="${p.road}"/>`);
  parts.push(`<g stroke="${p.window}" stroke-width="4" opacity="0.16" stroke-dasharray="36 44"><line x1="0" y1="1790" x2="1080" y2="1790"/></g>`);
  parts.push(`<g opacity="0.12"><rect x="170" y="1490" width="10" height="380" fill="${p.window}"/><rect x="912" y="1490" width="10" height="380" fill="${p.window}"/></g>`);
  for (const x of [200, 900]) {
    parts.push(`<g><rect x="${x - 5}" y="900" width="10" height="470" fill="${p.ink}"/><path d="M${x - 5} 908 C${x - 5} 868 ${x + 50} 858 ${x + 60} 906" stroke="${p.ink}" stroke-width="9" fill="none"/>
      <circle cx="${x + 60}" cy="914" r="11" fill="${blackout ? p.ink4 : p.window}"/>`);
    if (!blackout) parts.push(`<circle cx="${x + 60}" cy="914" r="92" fill="url(#lampGlow)"/><path d="M${x + 42} 926 L${x + 78} 926 L${x + 240} 1480 L${x - 140} 1480 Z" fill="url(#beamGradient)" opacity="0.26"/>`);
    parts.push("</g>");
  }
  if (env.props.has("car")) {
    parts.push(`<g transform="translate(620 1510) scale(1.12)">
      <ellipse cx="0" cy="104" rx="250" ry="24" fill="#000" opacity="0.45"/>
      <path d="M-210 58 L-186 -16 L-100 -54 L82 -54 L168 -10 L206 58 Z" fill="${p.ink4}" stroke="${p.haze}" stroke-width="1.6" stroke-opacity="0.35"/>
      <path d="M-148 2 L-88 -34 L62 -34 L128 0 Z" fill="${p.ink3}"/>
      <path d="M-140 4 L-86 -28 L60 -28 L120 4 Z" fill="${p.haze}" opacity="0.22"/>
      <path d="M-120 -34 L-70 -48 L0 -48 L-18 -34 Z" fill="${p.haze}" opacity="0.2"/>
      <circle cx="-118" cy="66" r="42" fill="${p.person}"/><circle cx="-118" cy="66" r="17" fill="${p.ink3}"/>
      <circle cx="128" cy="66" r="42" fill="${p.person}"/><circle cx="128" cy="66" r="17" fill="${p.ink3}"/>
      <circle cx="-198" cy="22" r="12" fill="${p.window}" opacity="${blackout ? 0.55 : 1}"/>
      <circle cx="196" cy="24" r="8" fill="#ff3b30" opacity="0.9"/>
      <path d="M-208 24 L-530 110 L-530 230 L-208 82 Z" fill="url(#beamGradient)" opacity="${blackout ? 0.16 : 0.45}"/>
      <rect x="-30" y="-12" width="80" height="18" rx="8" fill="${p.ink4}" opacity="0.9"/>
    </g>`);
  }
  if (env.props.has("person") || env.props.has("hero")) parts.push(personStanding(780, 1390, 0.9, p, -2, env.props.has("hero")));
  if (env.props.has("cat")) parts.push(cat(430, 1370, 0.65, p));
  if (env.props.has("rain")) parts.push(rain(env));
  if (env.props.has("fog")) parts.push(`<rect y="1150" width="${WIDTH}" height="700" fill="url(#fog)"/>`);
  parts.push(atmosphere(env));
  return parts.join("");
}
function candleScene(env) {
  const { p } = env;
  const parts = [];
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink}"/>`);
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#candleRoom)"/>`);
  const bokeh = [];
  for (let i = 0; i < 26; i += 1) {
    const x = between(env.rnd, 60, 1020);
    const y = between(env.rnd, 260, 1020);
    const r = between(env.rnd, 8, 34);
    bokeh.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${p.window}" opacity="${round(between(env.rnd, 0.05, 0.18))}"/>`);
  }
  parts.push(`<g filter="url(#softBlur)">${bokeh.join("")}</g>`);
  parts.push(`<g opacity="0.55"><rect x="60" y="220" width="380" height="620" fill="${p.ink2}"/><rect x="70" y="230" width="360" height="600" fill="url(#candleWindow)"/><line x1="250" y1="230" x2="250" y2="830" stroke="${p.ink}" stroke-width="14"/></g>`);
  parts.push(`<rect y="1000" width="${WIDTH}" height="920" fill="${p.floor}"/>`);
  parts.push(`<rect y="986" width="${WIDTH}" height="18" fill="${p.ink4}"/>`);
  parts.push(`<g transform="translate(70 1030) rotate(-3)"><rect width="320" height="54" rx="5" fill="${p.ink3}"/><rect y="10" width="320" height="7" fill="${p.ink4}"/></g>`);
  parts.push(`<g transform="translate(790 860) rotate(4)"><rect width="180" height="220" rx="5" fill="${p.ink4}"/><rect x="14" y="14" width="152" height="156" fill="${p.ink3}"/><circle cx="72" cy="76" r="21" fill="${p.haze}" opacity="0.24"/><path d="M32 142 L90 76 L138 142 Z" fill="${p.haze}" opacity="0.18"/></g>`);
  parts.push(`<circle cx="540" cy="1000" r="760" fill="url(#candleGlow)" opacity="0.82"/>`);
  parts.push(candle(540, 1270, 2.5, p));
  if (env.props.has("mug")) parts.push(mug(750, 1300, 1.2, p));
  if (env.props.has("hands")) {
    parts.push(`<g fill="${p.person}">
      <ellipse cx="420" cy="1425" rx="74" ry="36" transform="rotate(-18 420 1425)"/>
      <ellipse cx="660" cy="1425" rx="74" ry="36" transform="rotate(18 660 1425)"/>
      <rect x="470" y="1398" width="62" height="22" rx="11" transform="rotate(-12 470 1398)"/>
      <rect x="486" y="1382" width="58" height="20" rx="10" transform="rotate(-20 486 1382)"/>
      <rect x="548" y="1398" width="62" height="22" rx="11" transform="rotate(12 610 1420)"/>
      <rect x="536" y="1382" width="58" height="20" rx="10" transform="rotate(20 594 1402)"/>
    </g>
    <g fill="${p.accent}" opacity="0.18">
      <ellipse cx="470" cy="1415" rx="42" ry="16" transform="rotate(-18 470 1415)"/>
      <ellipse cx="610" cy="1415" rx="42" ry="16" transform="rotate(18 610 1415)"/>
    </g>`);
  }
  if (env.props.has("cat")) parts.push(cat(250, 1450, 1, p));
  parts.push(particles(env, "#ffb347", 34));
  parts.push(atmosphere(env));
  return parts.join("");
}
function corridorScene(env) {
  const { p } = env;
  const parts = [];
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink}"/>`);
  parts.push(`<path d="M0 0 L1080 0 L640 760 L440 760 Z" fill="${p.ink2}"/>`);
  parts.push(`<path d="M0 1920 L1080 1920 L640 1080 L440 1080 Z" fill="${p.floor}"/>`);
  parts.push(`<path d="M0 0 L440 760 L440 1080 L0 1920 Z" fill="${p.ink3}"/>`);
  parts.push(`<path d="M1080 0 L640 760 L640 1080 L1080 1920 Z" fill="${p.ink3}"/>`);
  for (let i = 0; i < 4; i += 1) {
    const t = i / 4;
    const x = 440 * t;
    const yTop = 760 * t;
    const yBottom = 1080 + 840 * t;
    parts.push(`<path d="M${round(x)} ${round(yTop)} L${round(x + 130 - i * 18)} ${round(yTop + 46)} L${round(x + 130 - i * 18)} ${round(yBottom - 40)} L${round(x)} ${round(yBottom)} Z" fill="${i === 2 ? p.ink4 : p.ink2}" opacity="0.95"/>`);
    parts.push(`<rect x="${round(x + 16)}" y="${round(yTop + 34)}" width="5" height="${round((yBottom - yTop) * 0.28)}" fill="${p.accent}" opacity="0.4"/>`);
  }
  parts.push(`<rect x="440" y="740" width="200" height="360" fill="${p.ink4}"/>`);
  parts.push(`<rect x="460" y="770" width="160" height="300" fill="${p.accent}" opacity="0.12"/>`);
  parts.push(`<circle cx="540" cy="760" r="120" fill="url(#emergencyGlow)"/>`);
  parts.push(`<rect x="450" y="700" width="56" height="26" rx="4" fill="#ff3b30" opacity="0.85"/><rect x="514" y="700" width="56" height="26" rx="4" fill="#ff3b30" opacity="0.5"/>`);
  parts.push(`<g transform="translate(870 560)"><circle r="14" fill="${p.accent}"/><circle r="140" fill="url(#emergencyGlow)"/><path d="M-10 10 L10 10 L210 820 L-160 760 Z" fill="url(#beamGradient)" opacity="0.16"/></g>`);
  if (env.props.has("alarm")) parts.push(`<g transform="translate(930 380)"><rect x="-26" y="-18" width="52" height="36" rx="8" fill="${p.ink4}"/><circle cx="0" cy="0" r="10" fill="${p.accent}"/></g>`);
  if (env.props.has("person") || env.props.has("hero")) parts.push(personStanding(540, 1100, 0.9, p, 0, env.props.has("hero")));
  parts.push(atmosphere(env));
  return parts.join("");
}
function dawnScene(env) {
  const { p } = env;
  const parts = [sky(env)];
  const sunX = 540;
  const sunY = 1010;
  parts.push(`<circle cx="${sunX}" cy="${sunY}" r="420" fill="url(#sunGlow)"/>`);
  parts.push(`<circle cx="${sunX}" cy="${sunY}" r="110" fill="${p.moon}" opacity="0.95"/>`);
  parts.push(`<circle cx="${sunX}" cy="${sunY}" r="92" fill="#fff4d6" opacity="0.8"/>`);
  parts.push(skyline(env, { baseY: 1310, minHeight: 260, maxHeight: 560, fill: p.ink3, opacity: 1, windows: true, seedOffset: 12, spread: 0.9 }));
  parts.push(`<path d="M0 1390 C220 1280 360 1320 520 1400 C700 1488 900 1420 1080 1340 L1080 1920 L0 1920 Z" fill="${p.ink2}"/>`);
  parts.push(`<path d="M0 1450 C280 1370 460 1450 640 1510 C820 1570 980 1510 1080 1460 L1080 1920 L0 1920 Z" fill="${p.ink}"/>`);
  if (env.props.has("birds")) {
    parts.push(`<g stroke="${p.ink}" stroke-width="3" fill="none" opacity="0.65">
      <path d="M300 620 q14 -14 28 0 q14 -14 28 0"/><path d="M380 560 q10 -10 20 0 q10 -10 20 0"/><path d="M690 680 q12 -12 24 0 q12 -12 24 0"/>
    </g>`);
  }
  if (env.props.has("mother")) parts.push(personStanding(870, 1430, 1.28, p));
  if (env.props.has("person") || env.props.has("hero")) parts.push(personStanding(env.props.has("mother") ? 680 : 770, 1440, env.props.has("mother") ? 1.5 : 1.32, p, 0, env.props.has("hero")));
  if (env.props.has("cat")) parts.push(cat(260, 1500, 0.7, p));
  parts.push(atmosphere(env));
  return parts.join("");
}
function abstractScene(env) {
  const { p } = env;
  const parts = [];
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink}"/>`);
  parts.push(`<circle cx="540" cy="820" r="680" fill="url(#abstractGlow)"/>`);
  parts.push(`<g fill="none" stroke="${p.accent}" opacity="0.14">
    <circle cx="540" cy="820" r="240"/><circle cx="540" cy="820" r="360"/><circle cx="540" cy="820" r="500"/>
  </g>`);
  parts.push(skyline(env, { baseY: 1700, minHeight: 120, maxHeight: 340, fill: p.ink2, opacity: 0.7, windows: true, seedOffset: 21, spread: 0.8 }));
  parts.push(particles(env, p.accent, 70));
  if (env.props.has("person") || env.props.has("hero")) parts.push(personStanding(540, 1480, 1.15, p, 0, env.props.has("hero")));
  parts.push(atmosphere(env));
  return parts.join("");
}
var DEFAULT_HERO_PROPS = {
  city: ["moon", "stars", "hero", "power-lines"],
  street: ["streetlamp", "rain", "hero"],
  room: ["hero", "candle", "plant"],
  rooftop: ["moon", "stars", "hero", "antenna"],
  candle: ["mug", "photo"],
  corridor: ["emergency", "hero"],
  dawn: ["sun", "birds", "hero"],
  abstract: ["particles"],
  portrait: ["hero"]
};
function portraitScene(env) {
  const { p } = env;
  const parts = [];
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink}"/>`);
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#portraitRoom)"/>`);
  const bokeh = [];
  for (let i = 0; i < 22; i += 1) {
    const x = between(env.rnd, 40, 1040);
    const y = between(env.rnd, 120, 760);
    const r = between(env.rnd, 10, 46);
    bokeh.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${p.window}" opacity="${round(between(env.rnd, 0.04, 0.14))}"/>`);
  }
  parts.push(`<g filter="url(#softBlur)">${bokeh.join("")}</g>`);
  parts.push(`<g opacity="0.35"><rect x="60" y="150" width="960" height="760" fill="none" stroke="${p.ink4}" stroke-width="22"/><line x1="540" y1="150" x2="540" y2="910" stroke="${p.ink4}" stroke-width="14"/><line x1="60" y1="560" x2="1020" y2="560" stroke="${p.ink4}" stroke-width="14"/></g>`);
  parts.push(`<circle cx="540" cy="1320" r="620" fill="url(#candleGlow)" opacity="0.45"/>`);
  parts.push(`<g transform="translate(540 900)">
    <path d="M-250 610 C-258 300 -200 110 -95 35 L95 35 C200 110 258 300 250 610 Z" fill="${p.person}"/>
    <rect x="-48" y="-155" width="96" height="120" fill="${p.person}"/>
    <ellipse cx="0" cy="-230" rx="120" ry="145" fill="${p.person}"/>
    <path d="M-126 -250 C-110 -390 110 -392 132 -250 L112 -130 C78 -198 -78 -198 -112 -130 Z" fill="${p.person}"/>
    ${env.props.has("hero") ? `<path d="M-150 -92 C-70 -34 70 -34 150 -92 L136 6 C62 55 -62 55 -136 6 Z" fill="${p.accent}"/><path d="M80 -6 L124 235 L56 252 L14 38 Z" fill="${p.accent}" opacity="0.9"/>` : ""}
    <path d="M-250 610 C-258 300 -200 110 -95 35" fill="none" stroke="${p.accent}" stroke-width="4" opacity="0.26"/>
    <path d="M-126 -250 C-110 -390 110 -392 132 -250" fill="none" stroke="${p.accent}" stroke-width="3" opacity="0.2"/>
  </g>`);
  parts.push(atmosphere(env));
  parts.push(particles(env, "#ffb347", 24));
  return parts.join("");
}
var SETS = {
  city: cityScene,
  rooftop: cityScene,
  street: streetScene,
  room: roomScene,
  candle: candleScene,
  corridor: corridorScene,
  dawn: dawnScene,
  abstract: abstractScene,
  portrait: portraitScene
};
var DEFAULT_PROPS = {
  city: ["moon", "stars", "person", "power-lines"],
  street: ["streetlamp", "rain"],
  room: ["person", "candle", "plant"],
  rooftop: ["moon", "stars", "person", "antenna"],
  candle: ["mug", "photo"],
  corridor: ["emergency", "person"],
  dawn: ["sun", "birds", "person"],
  abstract: ["particles"],
  portrait: ["person"]
};
function renderSceneSvg(scene, project) {
  const palette = PALETTE_MAP[scene.palette] ?? PALETTE_MAP[project.palette] ?? PALETTE_MAP.midnight;
  const variant = (scene.variant ?? "normal").toLowerCase();
  const day = scene.set === "dawn" || variant === "dawn";
  const defaults = project.protagonist === void 0 ? DEFAULT_PROPS[scene.set] : DEFAULT_HERO_PROPS[scene.set] ?? DEFAULT_PROPS[scene.set];
  const props = new Set(scene.props ?? defaults ?? []);
  const env = {
    w: WIDTH,
    h: HEIGHT,
    p: palette,
    rnd: mulberry32(hashSeed(`${project.id}/${scene.id}/${scene.set}/${variant}`)),
    scene,
    variant,
    props,
    day
  };
  const draw = SETS[scene.set] ?? abstractScene;
  const art = draw(env);
  const vignette = `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#vignette)"/>`;
  const safeTop = `<rect width="${WIDTH}" height="240" fill="url(#topFade)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    ${linear("sky", [[0, palette.skyTop], [0.42, palette.skyMid], [0.78, palette.skyBottom], [1, palette.ink]])}
    ${linear("horizonGlow", [[0, palette.glow, 0], [0.45, palette.glow, 0.06], [0.62, palette.glow, 0.14], [1, palette.ink, 0]])}
    ${linear("haze", [[0, palette.haze, 0], [0.5, palette.haze, 0.18], [1, palette.haze, 0]])}
    ${linear("bottomFade", [[0, palette.ink, 0], [0.45, palette.ink, 0.45], [1, palette.ink, 0.92]])}
    ${linear("topFade", [[0, palette.ink, 0.65], [1, palette.ink, 0]])}
    ${linear("roomWall", [[0, palette.ink3], [0.6, palette.ink2], [1, palette.ink]])}
    ${linear("candleRoom", [[0, palette.ink, 0.2], [0.55, palette.ink, 0.1], [1, palette.ink, 0.7]])}
    ${linear("beamGradient", [[0, palette.window, 0.28], [1, palette.window, 0]])}
    ${linear("tvNoise", [[0, palette.window], [0.4, palette.ink4], [0.7, palette.windowDim], [1, palette.ink2]])}
    ${glow("moonGlow", palette.moon, 0.25)}
    ${glow("candleGlow", "#ffbd6e", 0.66)}
    ${glow("lampGlow", palette.window, 0.35)}
    ${glow("emergencyGlow", palette.accent, 0.42)}
    ${glow("sunGlow", palette.glow, 0.38)}
    ${glow("abstractGlow", palette.accent, 0.2)}
    <radialGradient id="vignette" cx="50%" cy="46%" r="72%">
      <stop offset="0.55" stop-color="${palette.ink}" stop-opacity="0"/>
      <stop offset="1" stop-color="${palette.ink}" stop-opacity="0.62"/>
    </radialGradient>
    <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${palette.haze}" stop-opacity="0"/><stop offset="0.5" stop-color="${palette.haze}" stop-opacity="0.22"/><stop offset="1" stop-color="${palette.haze}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="windowClip"><rect x="150" y="300" width="780" height="880"/></clipPath>
    <linearGradient id="shopLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd08a" stop-opacity="0.35"/><stop offset="1" stop-color="#ffd08a" stop-opacity="0"/></linearGradient>
    <linearGradient id="portraitRoom" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${palette.ink2}"/><stop offset="0.55" stop-color="${palette.ink3}"/><stop offset="1" stop-color="${palette.ink}"/></linearGradient>
    <linearGradient id="moonBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc7ff" stop-opacity="0.22"/><stop offset="1" stop-color="#9cc7ff" stop-opacity="0"/></linearGradient>
    <linearGradient id="candleWindow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1a12"/><stop offset="1" stop-color="#0a0708"/></linearGradient>
    <filter id="softBlur"><feGaussianBlur stdDeviation="18"/></filter>
  </defs>
  ${art}
  ${safeTop}
  ${vignette}
</svg>`;
}

// src/host/render/render.ts
var END_CARD_SECONDS = 2.8;
var FPS = 30;
var WIDTH2 = 1080;
var HEIGHT2 = 1920;
function assetsFontsDir() {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const candidate of [
    join3(here, "../assets/fonts"),
    join3(here, "../../assets/fonts"),
    join3(here, "../../../assets/fonts")
  ]) {
    if (existsSync2(candidate)) return candidate;
  }
  throw new Error("StoryReel assets/fonts are missing from the installed package");
}
function filterPath(path) {
  return path.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}
function cameraFilter(scene, frames) {
  const last = Math.max(1, frames - 1);
  const centerX = "(iw-iw/zoom)/2";
  const centerY = "(ih-ih/zoom)/2";
  switch (scene.camera) {
    case "pull-out":
      return `zoompan=z='1.12-0.10*on/${last}':x='${centerX}':y='${centerY}':d=${frames}:s=${WIDTH2}x${HEIGHT2}:fps=${FPS}`;
    case "pan-left":
      return `zoompan=z='1.08':x='(iw-iw/zoom)*(0.66-0.32*on/${last})':y='${centerY}':d=${frames}:s=${WIDTH2}x${HEIGHT2}:fps=${FPS}`;
    case "pan-right":
      return `zoompan=z='1.08':x='(iw-iw/zoom)*(0.34+0.32*on/${last})':y='${centerY}':d=${frames}:s=${WIDTH2}x${HEIGHT2}:fps=${FPS}`;
    case "drift-up":
      return `zoompan=z='1.08':x='${centerX}':y='(ih-ih/zoom)*(0.70-0.38*on/${last})':d=${frames}:s=${WIDTH2}x${HEIGHT2}:fps=${FPS}`;
    case "static":
      return `zoompan=z='1.03':x='${centerX}':y='${centerY}':d=${frames}:s=${WIDTH2}x${HEIGHT2}:fps=${FPS}`;
    default:
      return `zoompan=z='1.02+0.11*on/${last}':x='${centerX}':y='(ih-ih/zoom)*(0.50-0.06*on/${last})':d=${frames}:s=${WIDTH2}x${HEIGHT2}:fps=${FPS}`;
  }
}
function gradeFilter(scene) {
  if (scene.variant === "blackout") return "eq=contrast=1.06:brightness=0.022:saturation=0.94";
  if (scene.variant === "emergency") return "eq=contrast=1.08:brightness=0.014:saturation=0.9";
  const palette = scene.palette;
  const grade = palette === "noir" ? "eq=contrast=1.14:saturation=0.86:brightness=-0.012" : palette === "ember" ? "eq=contrast=1.06:saturation=1.08:brightness=-0.004" : palette === "dawn" ? "eq=contrast=1.02:saturation=1.12:brightness=0.008" : palette === "emergency" ? "eq=contrast=1.12:saturation=0.88:brightness=-0.01" : palette === "cold" ? "eq=contrast=1.06:saturation=0.94" : "eq=contrast=1.08:saturation=1.02:brightness=-0.008";
  return grade;
}
async function renderStill(scene, project, file) {
  const svg = renderSceneSvg(scene, project);
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(file);
}
async function renderClip(scene, project, still, output, fadeIn, fadeOut, signal) {
  const frames = Math.max(2, Math.round(scene.duration * FPS));
  const filters = [
    "scale=1620:2880:flags=lanczos",
    cameraFilter(scene, frames),
    gradeFilter(scene),
    "noise=alls=2:allf=t"
  ].filter(Boolean);
  if (scene.fx.includes("flicker")) {
    filters.push("eq=brightness='0.014*sin(2*PI*t*7)+0.008*sin(2*PI*t*17)':eval=frame");
  }
  if (fadeIn === "black") filters.push("fade=t=in:st=0:d=0.35");
  if (fadeIn === "white") filters.push("fade=t=in:st=0:d=0.10:color=white");
  if (fadeOut) filters.push(`fade=t=out:st=${Math.max(0, scene.duration - 0.36).toFixed(2)}:d=0.36`);
  filters.push("format=yuv420p");
  await ffmpeg([
    "-i",
    still,
    "-vf",
    filters.join(","),
    "-frames:v",
    String(frames),
    "-r",
    String(FPS),
    "-an",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "18",
    "-pix_fmt",
    "yuv420p",
    output
  ], { signal });
}
function endCardScene(project) {
  return {
    id: "end-card",
    duration: END_CARD_SECONDS,
    set: "abstract",
    variant: "end",
    props: ["particles"],
    palette: project.palette,
    camera: "pull-out",
    fx: ["grain"],
    captions: [],
    sfx: [],
    transition: "fade"
  };
}
function srtTime(seconds) {
  const total = Math.max(0, seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor(total % 3600 / 60);
  const s = Math.floor(total % 60);
  const ms = Math.round((total - Math.floor(total)) * 1e3);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(Math.min(999, ms)).padStart(3, "0")}`;
}
function buildSrt(timeline) {
  const lines = [];
  let index = 1;
  for (const { scene, start, duration } of timeline) {
    if (scene.title !== void 0) {
      lines.push(String(index), `${srtTime(start + 0.1)} --> ${srtTime(start + duration - 0.1)}`, scene.title.text, "");
      index += 1;
      continue;
    }
    if (scene.captions.length === 0) continue;
    const weights = scene.captions.map((caption) => Math.max(4, caption.split(/\s+/).length + 2));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const budget = Math.max(0.6, duration - 0.34);
    let offset = 0;
    scene.captions.forEach((caption, captionIndex) => {
      const share = (weights[captionIndex] ?? 1) / total;
      const from = start + 0.17 + budget * offset;
      offset += share;
      const to = captionIndex === scene.captions.length - 1 ? start + 0.17 + budget : start + 0.17 + budget * offset;
      lines.push(String(index), `${srtTime(from)} --> ${srtTime(Math.max(from + 0.4, to))}`, caption, "");
      index += 1;
    });
  }
  return `${lines.join("\n").trimEnd()}
`;
}
async function writeVoiceTrack(timeline, narration, file, total, signal) {
  const entries = timeline.map((item) => ({ clip: narration.clips.get(item.scene.id), start: item.start })).filter((entry) => entry.clip !== void 0);
  if (entries.length === 0) return false;
  const args = [];
  for (const entry of entries) args.push("-i", entry.clip.file);
  const filters = entries.map((entry, index) => {
    const delay = Math.max(0, Math.round((entry.start + 0.18) * 1e3));
    return `[${index}:a]adelay=${delay}|${delay}[v${index}]`;
  });
  const mixInputs = entries.map((_entry, index) => `[v${index}]`).join("");
  filters.push(`${mixInputs}amix=inputs=${entries.length}:normalize=0:duration=longest[voice]`);
  args.push(
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[voice]",
    "-t",
    total.toFixed(3),
    "-ar",
    "48000",
    "-ac",
    "2",
    "-c:a",
    "pcm_s16le",
    file
  );
  await ffmpeg(args, { signal });
  return true;
}
async function renderPart(options) {
  const { project, part, projectDir, signal } = options;
  const onProgress = options.onProgress ?? (() => void 0);
  if (part.scenes.length === 0) throw new Error(`part "${part.title}" has no scenes; write the script first`);
  await assertFfmpeg();
  const rendersDir = join3(projectDir, "renders");
  const work = join3(rendersDir, `.work-${part.id}-${Date.now()}`);
  await mkdir3(work, { recursive: true });
  const base = `${part.id}`;
  const assPath = join3(rendersDir, `${base}.ass`);
  const srtPath = join3(rendersDir, `${base}.srt`);
  const videoPath = join3(rendersDir, `${base}.mp4`);
  const posterPath = join3(rendersDir, `${base}.poster.jpg`);
  const soundPath = join3(work, "bed.wav");
  const voicePath = join3(work, "voice.wav");
  const fonts = assetsFontsDir();
  try {
    await onProgress(2, "Recording voiceover");
    const narration = await prepareNarration(project, part, projectDir, signal, async (done, total2) => {
      await onProgress(2 + Math.round(done / Math.max(1, total2) * 6), `Recording voiceover ${done}/${total2}`);
    });
    const narratedScenes = part.scenes.map((scene) => {
      const clip = narration.clips.get(scene.id);
      if (clip === void 0) return scene;
      return { ...scene, duration: Math.min(20, Math.max(scene.duration, Math.round((clip.duration + 0.45) * 10) / 10)) };
    });
    const scenesTotal = narratedScenes.reduce((sum, scene) => sum + scene.duration, 0);
    const total = scenesTotal + END_CARD_SECONDS;
    const timeline = [];
    let cursor = 0;
    for (const scene of narratedScenes) {
      timeline.push({ scene, start: cursor, duration: scene.duration });
      cursor += scene.duration;
    }
    await onProgress(8, narration.voice.lines === 0 ? "Score only" : "Voiceover ready");
    const nextPart = project.parts[project.parts.indexOf(part) + 1];
    const endCard = nextPart === void 0 ? { eyebrow: "The end", title: project.title, subtitle: project.parts.length === 1 ? "A StoryReel short." : "All parts are waiting in the studio." } : { eyebrow: "Next time", title: nextPart.title, subtitle: `Part ${project.parts.indexOf(nextPart) + 1} of ${project.parts.length} \xB7 Follow for the rest` };
    const ass = buildAss({ project, partIndex: project.parts.indexOf(part), scenes: timeline, duration: total, endCard });
    await writeFile4(assPath, ass, "utf8");
    await writeFile4(srtPath, buildSrt(timeline), "utf8");
    await onProgress(4, "Writing captions");
    const cues = timeline.map((item) => ({ time: item.start, sfx: item.scene.sfx }));
    cues.push({ time: Math.max(0, total - END_CARD_SECONDS + 0.05), sfx: nextPart === void 0 ? ["dawn"] : ["whoosh", "riser"] });
    await writeFile4(soundPath, renderSoundBed({
      duration: total,
      palette: project.palette,
      partIndex: project.parts.indexOf(part),
      cues,
      resolve: nextPart === void 0
    }));
    await onProgress(10, "Scoring the part");
    const clips = [];
    for (let index = 0; index < timeline.length; index += 1) {
      const { scene } = timeline[index];
      const still = join3(work, `still-${String(index).padStart(2, "0")}.png`);
      const clip = join3(work, `clip-${String(index).padStart(2, "0")}.mp4`);
      await renderStill(scene, project, still);
      const incoming = index === 0 ? "none" : scene.transition === "flash" ? "white" : scene.transition === "fade" ? "black" : "none";
      const next = timeline[index + 1];
      const fadeOut = next !== void 0 && next.scene.transition === "fade";
      await renderClip(scene, project, still, clip, incoming, fadeOut, signal);
      clips.push(clip);
      const progress = 12 + Math.round((index + 1) / (timeline.length + 1) * 62);
      await onProgress(progress, `Directing scene ${index + 1} of ${timeline.length}`);
      if (signal?.aborted === true) throw new Error("render cancelled");
    }
    const endScene = endCardScene(project);
    const endStill = join3(work, "still-end.png");
    const endClip = join3(work, "clip-end.mp4");
    await renderStill(endScene, project, endStill);
    await renderClip(endScene, project, endStill, endClip, "black", false, signal);
    clips.push(endClip);
    await onProgress(78, "Assembling the cut");
    const list = join3(work, "clips.txt");
    await writeFile4(list, clips.map((file) => `file '${resolve(file).replace(/'/g, "'\\''")}'`).join("\n") + "\n", "utf8");
    const cut = join3(work, "cut.mp4");
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", cut], { signal });
    const hasVoice = await writeVoiceTrack(timeline, narration, voicePath, total, signal);
    if (hasVoice) await onProgress(82, "Mixing narration");
    await onProgress(84, "Burning captions");
    const assFilter = `ass=filename=${filterPath(assPath)}:fontsdir=${filterPath(fonts)}`;
    const audioFilter = hasVoice ? "[2:a]volume=1.0,asplit=2[voice][sc];[1:a][sc]sidechaincompress=threshold=0.025:ratio=6:attack=20:release=420:makeup=1[ducked];[ducked][voice]amix=inputs=2:normalize=0:duration=longest,alimiter=limit=0.95,loudnorm=I=-16:TP=-1.5:LRA=11[a]" : "[1:a]alimiter=limit=0.92,loudnorm=I=-16:TP=-1.5:LRA=11[a]";
    const inputs = hasVoice ? ["-i", cut, "-i", soundPath, "-i", voicePath] : ["-i", cut, "-i", soundPath];
    await ffmpeg([
      ...inputs,
      "-filter_complex",
      `[0:v]${assFilter},vignette=PI/5,format=yuv420p[v];${audioFilter}`,
      "-map",
      "[v]",
      "-map",
      "[a]",
      "-t",
      total.toFixed(3),
      "-r",
      String(FPS),
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "21",
      "-maxrate",
      "10M",
      "-bufsize",
      "20M",
      "-profile:v",
      "high",
      "-level",
      "4.2",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-ar",
      "48000",
      "-movflags",
      "+faststart",
      "-metadata",
      `title=${part.title} \u2014 ${project.title}`,
      videoPath
    ], { signal });
    await onProgress(95, "Making the poster");
    await ffmpeg([
      "-ss",
      String(Math.min(1.6, Math.max(0.3, total / 3))),
      "-i",
      videoPath,
      "-frames:v",
      "1",
      "-vf",
      "scale=720:1280:flags=lanczos",
      "-q:v",
      "3",
      posterPath
    ], { signal });
    const stat3 = await import("node:fs/promises").then((fs) => fs.stat(videoPath));
    const record = {
      id: `${part.id}-${Date.now()}`,
      partId: part.id,
      status: "ready",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      duration: Math.round(total * 10) / 10,
      width: WIDTH2,
      height: HEIGHT2,
      fps: FPS,
      file: `${base}.mp4`,
      poster: `${base}.poster.jpg`,
      bytes: stat3.size,
      voice: narration.voice
    };
    await onProgress(100, "Ready");
    return {
      record,
      sceneDurations: Object.fromEntries(narratedScenes.map((scene) => [scene.id, scene.duration])),
      videoPath,
      posterPath,
      assPath,
      srtPath
    };
  } finally {
    await rm2(work, { recursive: true, force: true }).catch(() => void 0);
  }
}

// src/host/service.ts
function resolvePart(project, ref) {
  const trimmed = ref.trim();
  const byId = project.parts.find((part) => part.id === trimmed);
  if (byId !== void 0) return byId;
  const byTitle = project.parts.find((part) => part.title.toLowerCase() === trimmed.toLowerCase());
  if (byTitle !== void 0) return byTitle;
  const index = Number(trimmed);
  const byIndex = Number.isInteger(index) ? project.parts[index - 1] : void 0;
  if (byIndex !== void 0) return byIndex;
  throw new StoryValidationError(
    `Part "${ref}" was not found. Parts: ${project.parts.map((part, i) => `${i + 1}. ${part.title} (${part.id})`).join("; ")}`
  );
}
var StoryReelService = class {
  constructor(options) {
    this.options = options;
    this.store = new StoryStore(resolve2(options.root));
  }
  options;
  store;
  rendering = /* @__PURE__ */ new Set();
  /** Reset renders a previous process left in flight. */
  async recover() {
    return this.store.recoverInterrupted();
  }
  /** Absolute library root. */
  get root() {
    return this.store.root;
  }
  /** Create a project from a premise and part outline. */
  async create(spec) {
    const project = await this.store.create(spec);
    return { project, dir: this.store.dirOf(project.id) };
  }
  /** Replace a part's scenes and metadata. */
  async write(projectId, partRef, spec) {
    const result = await this.store.writePart(projectId, partRef, spec);
    return result;
  }
  /** List all projects. */
  list() {
    return this.store.list();
  }
  /** Load one project detail. */
  detail(projectId) {
    return this.store.detailById(projectId);
  }
  /** Resolve a media file inside a project and reject traversal. */
  mediaPath(projectId, file) {
    if (!/^[A-Za-z0-9._-]+$/.test(file)) throw new StoryValidationError("invalid media file name");
    return join4(this.store.dirOf(projectId), "renders", file);
  }
  /** Render parts sequentially and return their public URLs. */
  async render(projectId, partRefs, signal) {
    if (this.rendering.has(projectId)) {
      throw new StoryValidationError(`Project "${projectId}" is already rendering. Wait for the current render to finish.`);
    }
    this.rendering.add(projectId);
    try {
      const project = await this.store.get(projectId);
      const targets = partRefs === void 0 || partRefs.length === 0 ? project.parts.filter((part) => part.scenes.length > 0) : partRefs.map((ref) => resolvePart(project, ref));
      if (targets.length === 0) {
        throw new StoryValidationError("No part has scenes yet. Use story_video_write to author a part first.");
      }
      const withScenes = targets.filter((part) => part.scenes.length === 0);
      if (withScenes.length > 0) {
        throw new StoryValidationError(`Parts without scenes cannot be rendered: ${withScenes.map((part) => part.title).join(", ")}`);
      }
      const rendered = [];
      for (const part of targets) {
        if (signal?.aborted === true) throw new Error("render cancelled");
        const partIndex = project.parts.findIndex((candidate) => candidate.id === part.id);
        await this.store.setPartStatus(projectId, part.id, "rendering", { progress: 1, stage: "Preparing" });
        try {
          const product = await renderPart({
            project,
            part,
            projectDir: this.store.dirOf(projectId),
            signal,
            onProgress: async (progress, stage) => {
              await this.store.setPartStatus(projectId, part.id, "rendering", { progress, stage });
            }
          });
          await this.store.setPartStatus(projectId, part.id, "ready", {
            progress: 100,
            stage: "Ready",
            render: product.record
          });
          const fresh = await this.store.get(projectId);
          const current = fresh.parts[partIndex] ?? part;
          current.duration = product.record.duration;
          current.status = "ready";
          current.progress = 100;
          current.stage = "Ready";
          current.render = product.record;
          for (const scene of current.scenes) {
            const duration = product.sceneDurations[scene.id];
            if (duration !== void 0) scene.duration = duration;
          }
          delete current.error;
          await this.store.save(fresh);
          rendered.push({
            partId: part.id,
            title: part.title,
            duration: product.record.duration,
            file: product.record.file,
            url: `/storyreel-api/media/${projectId}/${product.record.file}?v=${encodeURIComponent(product.record.id)}`,
            posterUrl: `/storyreel-api/media/${projectId}/${product.record.poster}?v=${encodeURIComponent(product.record.id)}`,
            bytes: product.record.bytes,
            ...product.record.voice === void 0 ? {} : { voice: product.record.voice }
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          await this.store.setPartStatus(projectId, part.id, "error", { error: message, progress: 0, stage: "Failed" });
          throw error;
        }
      }
      const after = await this.store.get(projectId);
      return {
        projectId,
        projectTitle: after.title,
        projectDir: this.store.dirOf(projectId),
        parts: rendered,
        series: {
          partCount: after.parts.length,
          totalSeconds: Math.round(after.parts.reduce((sum, part) => sum + part.duration, 0))
        }
      };
    } finally {
      this.rendering.delete(projectId);
    }
  }
};

// src/host/tools.ts
import { join as join5 } from "node:path";
import { defineTool } from "@deepseek-ai/dsh-tools";
var SCENE_PARAMETERS = {
  type: "array",
  required: true,
  description: "Ordered scenes. 4-8 scenes make one 30-60s part.",
  items: {
    type: "object",
    additionalProperties: false,
    properties: {
      set: {
        type: "string",
        required: true,
        enum: SCENE_SETS,
        description: "Illustration set. city = skyline from a rooftop, rooftop = figure on a ledge, room = interior window, candle = table close-up, portrait = chest-up protagonist close-up, street = rainy street, corridor = emergency hallway, dawn = hopeful sunrise, abstract = title/hook space."
      },
      variant: {
        type: "string",
        description: "Set-specific mood, e.g. normal, blackout, dawn, rain, emergency. Blackout removes most lit windows."
      },
      props: {
        type: "array",
        items: { type: "string" },
        description: "Semantic props replacing the set defaults. Use `hero` for the protagonist (adds their consistent visual detail). Known: hero, person, mother, suitcase, moon, stars, rain, fog, embers, car, cat, plant, candle, mug, photo, hands, alarm, power-lines, antenna, water-tower, particles, plane, birds, sun, streetlamp, tv."
      },
      palette: { type: "string", enum: PALETTES, description: "Override the series palette for this scene." },
      camera: { type: "string", enum: CAMERAS, description: "Camera move. Default push-in." },
      fx: {
        type: "array",
        items: { type: "string", enum: SCENE_FX },
        description: "Post effects. flicker = practical-light wobble, grain = film texture."
      },
      captions: {
        type: "array",
        items: { type: "string" },
        description: "Caption cards, shown one at a time with word highlighting. 1-3 cards per scene, 4-12 words each. Write spoken-style, present tense."
      },
      narration: {
        type: "string",
        description: "Voiceover line for this scene, 1-2 sentences in the protagonist's close-third or first-person voice. If omitted, the captions are read aloud."
      },
      title: {
        type: "object",
        additionalProperties: false,
        description: "Full-frame title card. Use only for hooks, chapter cards, and final lines; hides captions.",
        properties: {
          eyebrow: { type: "string", description: "Small overline, e.g. PART 2 or 9:41 PM." },
          text: { type: "string", required: true, description: "Large title, at most 8 words." },
          subtitle: { type: "string", description: "Supporting line." }
        }
      },
      duration: { type: "number", description: "Seconds (1.6-15). Omit to derive from captions." },
      sfx: {
        type: "array",
        items: { type: "string", enum: SFX },
        description: "Sound cues at the scene start."
      },
      transition: { type: "string", enum: TRANSITIONS, description: "Transition into this scene." }
    }
  }
};
var GUIDE = `# StoryReel story guide

You are writing a vertical 9:16 short about **one person**. The viewer must feel what they feel, not admire a premise.

## The protagonist comes first
Every project needs a protagonist with four things:
- **Want** \u2014 what they are trying to get before the story starts.
- **Fear** \u2014 what they are running from, or what they are afraid of becoming.
- **Stake** \u2014 what they lose if they fail. Make it personal, not civic.
- **Detail** \u2014 one visual detail you can repeat: a red scarf, a yellow raincoat, a cracked phone.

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
- Alternate scale: wide city \u2192 intimate room \u2192 close-up candle \u2192 wide dawn.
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
- \`hero\` \u2014 the protagonist with their accent detail.
- \`mother\` \u2014 a second silhouette beside the hero (dawn, room).
- \`suitcase\` \u2014 a packed bag (room, street).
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
- The latest render of each part is available in the StoryReel studio inside DSH, with a vertical player and the full storyboard.`;
function text(value) {
  return JSON.stringify(value, null, 2);
}
function json2(value) {
  return JSON.parse(JSON.stringify(value));
}
function registerStoryTools(ctx, service) {
  ctx.tools.register(defineTool({
    name: "story_video_guide",
    description: "Read the StoryReel writing guide: series structure, scene rhythm, caption voice, sets, props, and sound cues. Call this before writing your first part.",
    parameters: {},
    output: {
      schema: { type: "string" },
      render: (_args, value) => [{ type: "text", text: value }]
    },
    async execute() {
      return GUIDE;
    }
  }));
  ctx.tools.register(defineTool({
    name: "story_video_create",
    description: 'Create a vertical story-video project centred on one protagonist: their want, fear, and the "what if" that breaks their ordinary world. Parts start empty; write each one with story_video_write.',
    parameters: {
      title: { type: "string", required: true, description: 'Series title, e.g. "What If the City Went Dark?"' },
      premise: { type: "string", required: true, description: "One or two sentences describing the promise of the series and the protagonist's personal stake." },
      protagonist: {
        type: "object",
        required: true,
        additionalProperties: false,
        description: "The person the audience follows. Every scene and every line is written around this character.",
        properties: {
          name: { type: "string", required: true, description: "First name, e.g. Maya." },
          age: { type: "number", description: "Age." },
          want: { type: "string", required: true, description: 'What they want before the story starts, e.g. "to leave the city for art school".' },
          fear: { type: "string", required: true, description: 'What they are afraid of, e.g. "becoming her mother".' },
          detail: { type: "string", description: 'One consistent visual detail, e.g. "red scarf".' }
        }
      },
      voice: {
        type: "object",
        additionalProperties: false,
        description: "Voiceover settings. Defaults to auto (Edge neural, flite fallback) with en-US-AvaNeural at 0.92x.",
        properties: {
          provider: { type: "string", enum: ["auto", "edge", "flite", "none"], description: "TTS provider. auto tries Edge then local flite." },
          name: { type: "string", description: "Edge voice name (e.g. en-US-AvaNeural, en-US-AndrewNeural) or flite voice (slt, kal, awb, rms)." },
          rate: { type: "number", description: "Speaking rate 0.7-1.2; 1 is normal." }
        }
      },
      parts: {
        type: "array",
        required: true,
        description: "Planned parts in order, 1-12.",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            title: { type: "string", required: true, description: 'Part title, e.g. "The First Hour".' },
            hook: { type: "string", description: "One-line promise for this part." }
          }
        }
      },
      palette: { type: "string", enum: PALETTES, description: "Series colour world. Default midnight." },
      accent: { type: "string", description: "Caption accent colour as #RRGGBB. Default #FFB347." },
      handle: { type: "string", description: "Watermark handle. Default @storyreel." }
    },
    output: {
      schema: { type: "json" },
      render: (_args, value) => [{ type: "text", text: text(value) }]
    },
    async execute(args) {
      const result = await service.create({
        title: args.title,
        premise: args.premise,
        protagonist: args.protagonist,
        ...args.voice === void 0 ? {} : { voice: args.voice },
        parts: args.parts.map((part) => ({ title: part.title, ...part.hook === void 0 ? {} : { hook: part.hook } })),
        ...args.palette === void 0 ? {} : { palette: args.palette },
        ...args.accent === void 0 ? {} : { accent: args.accent },
        ...args.handle === void 0 ? {} : { handle: args.handle }
      });
      return json2({
        projectId: result.project.id,
        title: result.project.title,
        protagonist: result.project.protagonist,
        voice: result.project.voice,
        directory: result.dir,
        parts: result.project.parts.map((part) => ({ id: part.id, title: part.title })),
        next: `Write the first part with story_video_write (project "${result.project.id}", part "${result.project.parts[0]?.id ?? "part-1"}").`
      });
    }
  }));
  ctx.tools.register(defineTool({
    name: "story_video_write",
    description: "Write or replace one part of a StoryReel series: title, optional hook, and 4-8 scenes. Captions become burned-in vertical subtitles with word highlighting; title scenes become full-frame cards. Read story_video_guide first for voice and rhythm.",
    parameters: {
      project: { type: "string", required: true, description: "Project id returned by story_video_create." },
      part: { type: "string", required: true, description: "Part id, exact title, or 1-based number." },
      title: { type: "string", description: "New part title. Omit to keep the current one." },
      hook: { type: "string", description: "One-line promise for this part." },
      scenes: SCENE_PARAMETERS
    },
    output: {
      schema: { type: "json" },
      render: (_args, value) => [{ type: "text", text: text(value) }]
    },
    async execute(args) {
      const project = await service.store.get(args.project);
      const existing = resolvePart(project, args.part);
      const hook = args.hook ?? existing.hook;
      const result = await service.write(args.project, args.part, {
        id: existing.id,
        title: args.title ?? existing.title,
        ...hook === void 0 ? {} : { hook },
        scenes: args.scenes
      });
      return json2({
        projectId: result.project.id,
        partId: result.part.id,
        title: result.part.title,
        durationSeconds: result.part.duration,
        sceneCount: result.part.scenes.length,
        scenes: result.part.scenes.map((scene) => ({
          id: scene.id,
          set: scene.set,
          duration: scene.duration,
          captions: scene.captions,
          ...scene.title === void 0 ? {} : { title: scene.title.text }
        })),
        firstFrame: result.project.partViews.find((view) => view.id === result.part.id)?.posterUrl,
        next: `Render it with story_video_render (project "${result.project.id}", parts ["${result.part.id}"]), or write the next part.`
      });
    }
  }));
  ctx.tools.register(defineTool({
    name: "story_video_render",
    description: "Render one or more StoryReel parts to 1080x1920 MP4 (H.264 + AAC) with a narrated voiceover, burned-in captions, synthesized score and sound design, a poster, ASS/SRT sidecars, and an end card. Rendering is local and usually takes 1.5-2.5x the video runtime.",
    parameters: {
      project: { type: "string", required: true, description: "Project id." },
      parts: {
        type: "array",
        items: { type: "string" },
        description: "Part ids, exact titles, or 1-based numbers. Omit to render every authored part."
      }
    },
    output: {
      schema: { type: "json" },
      render: (_args, value) => [{ type: "text", text: text(value) }]
    },
    async execute(args, exec) {
      const result = await service.render(args.project, args.parts, exec.signal);
      return json2({
        ...result,
        parts: result.parts.map((part) => ({
          ...part,
          videoPath: join5(result.projectDir, "renders", part.file),
          posterPath: join5(result.projectDir, "renders", (part.posterUrl.split("/").pop() ?? `${part.partId}.poster.jpg`).split("?")[0])
        })),
        note: "Open StoryReel from the session header to watch the parts in the vertical player."
      });
    }
  }));
  ctx.tools.register(defineTool({
    name: "story_video_list",
    description: "List StoryReel projects with their part counts, render status, and total duration. Use it to recover a project id or check what is ready.",
    parameters: {},
    output: {
      schema: { type: "json" },
      render: (_args, value) => [{ type: "text", text: text(value) }]
    },
    async execute() {
      return json2({ root: service.root, projects: await service.list() });
    }
  }));
  ctx.tools.register(defineTool({
    name: "story_video_inspect",
    description: "Read one StoryReel project: premise, per-part render status, scene list, captions, durations, and latest render urls.",
    parameters: {
      project: { type: "string", required: true, description: "Project id." }
    },
    output: {
      schema: { type: "json" },
      render: (_args, value) => [{ type: "text", text: text(value) }]
    },
    async execute(args) {
      const project = await service.detail(args.project);
      return json2({
        projectId: project.id,
        title: project.title,
        premise: project.premise,
        directory: service.store.dirOf(project.id),
        parts: project.partViews
      });
    }
  }));
}

// src/host/index.ts
var name = "storyreel";
var inject = ["tools"];
function expandRoot(config) {
  const raw = config?.root ?? process.env.DSH_STORYREEL_HOME;
  if (raw !== void 0 && raw.trim() !== "") {
    const expanded = raw.replace(/^~(?=$|[\\/])/, homedir());
    return expanded;
  }
  const home = process.env.DSH_HOME ?? join6(homedir(), ".dsh");
  return join6(home, "storyreel");
}
function apply(ctx, config) {
  const service = new StoryReelService({ root: expandRoot(config) });
  void service.recover().catch((error) => ctx.logger?.warn?.("StoryReel: could not recover interrupted renders", error));
  registerStoryTools(ctx, service);
  ctx.inject(["webServer", "connection"], (webCtx) => {
    webCtx.effect(
      () => webCtx.webServer.register({
        kind: "prefix",
        path: "/storyreel-api",
        handler: createStoryApi(webCtx, service)
      }),
      "storyreel: browser api and media route"
    );
  });
}
export {
  apply,
  inject,
  name
};
