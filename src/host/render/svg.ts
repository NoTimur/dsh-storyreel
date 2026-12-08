/**
 * Deterministic 2D vector scene painter.
 *
 * Every scene is authored as a composition of layered silhouettes, practical
 * lights, atmosphere and one clear subject. The result is rasterized once and
 * then moved by the camera in ffmpeg, which keeps rendering fast and the art
 * crisp. No text is painted here: captions and titles are burned by libass so
 * typography stays selectable, timed and consistent across parts.
 */
import type { Palette } from './palettes.ts'
import { PALETTE_MAP } from './palettes.ts'
import type { PaletteName, Project, Scene } from '../../shared/types.ts'

export const WIDTH = 1080
export const HEIGHT = 1920

interface Env {
  w: number
  h: number
  p: Palette
  rnd: () => number
  scene: Scene
  variant: string
  props: Set<string>
  /** True when the scene reads as daylight instead of night. */
  day: boolean
}

const round = (value: number): string => (Math.round(value * 10) / 10).toString()

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashSeed(text: string): number {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function between(rnd: () => number, min: number, max: number): number {
  return min + rnd() * (max - min)
}

function pick<T>(rnd: () => number, values: readonly T[]): T {
  return values[Math.floor(rnd() * values.length) % values.length] as T
}

function glow(id: string, color: string, opacity = 0.55): string {
  return `<radialGradient id="${id}" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/>
    <stop offset="0.45" stop-color="${color}" stop-opacity="${opacity * 0.35}"/>
    <stop offset="1" stop-color="${color}" stop-opacity="0"/>
  </radialGradient>`
}

function linear(id: string, stops: Array<[number, string, number?]>): string {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops
    .map(([offset, color, opacity]) => `<stop offset="${offset}" stop-color="${color}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`)
    .join('')}</linearGradient>`
}

/** Background sky, stars, moon and the shared bottom safety gradient. */
function sky(env: Env): string {
  const { p, w, h, rnd } = env
  const parts: string[] = []
  parts.push(`<rect width="${w}" height="${h}" fill="url(#sky)"/>`)
  parts.push(`<rect width="${w}" height="${h}" fill="url(#horizonGlow)"/>`)
  if (!env.day) {
    const count = 100
    const stars: string[] = []
    for (let i = 0; i < count; i += 1) {
      const x = between(rnd, 0, w)
      const y = between(rnd, 0, h * 0.62)
      const r = between(rnd, 0.5, 1.7)
      const o = between(rnd, 0.18, 0.8)
      stars.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${p.moon}" opacity="${round(o)}"/>`)
    }
    parts.push(`<g>${stars.join('')}</g>`)
    if (env.props.has('moon')) {
      const x = env.scene.set === 'rooftop' ? 770 : 810
      const y = env.scene.set === 'rooftop' ? 330 : 300
      const r = env.scene.set === 'candle' ? 60 : 52
      parts.push(`<circle cx="${x}" cy="${y}" r="${r * 4.6}" fill="url(#moonGlow)"/>`)
      parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${p.moon}" opacity="0.92"/>`)
      parts.push(`<circle cx="${x - r * 0.25}" cy="${y - r * 0.2}" r="${r * 0.16}" fill="${p.ink3}" opacity="0.18"/>`)
      parts.push(`<circle cx="${x + r * 0.3}" cy="${y + r * 0.28}" r="${r * 0.1}" fill="${p.ink3}" opacity="0.14"/>`)
    }
  }
  return parts.join('')
}

/** Faint city haze on the horizon; most scenes get depth from this alone. */
function atmosphere(env: Env): string {
  return `<rect y="${HEIGHT * 0.42}" width="${WIDTH}" height="${HEIGHT * 0.38}" fill="url(#haze)"/>
  <rect y="${HEIGHT * 0.68}" width="${WIDTH}" height="${HEIGHT * 0.32}" fill="url(#bottomFade)"/>`
}

/** One skyline layer; window density is the story's main "is the city alive?" signal. */
function skyline(
  env: Env,
  options: { baseY: number; minHeight: number; maxHeight: number; fill: string; opacity: number; windows: boolean; seedOffset: number; spread?: number },
): string {
  const { rnd, p, variant } = env
  const parts: string[] = []
  let x = -60
  const spread = options.spread ?? 1
  while (x < WIDTH + 80) {
    const width = between(rnd, 46, 128) * spread
    const height = between(rnd, options.minHeight, options.maxHeight)
    const top = options.baseY - height
    const notches = rnd()
    let path = `M${round(x)} ${round(options.baseY)} L${round(x)} ${round(top)}`
    if (notches > 0.72) {
      const step = width * between(rnd, 0.25, 0.5)
      path += ` L${round(x + step)} ${round(top)} L${round(x + step)} ${round(top - between(rnd, 12, 46))} L${round(x + width)} ${round(top - between(rnd, 12, 46))} L${round(x + width)} ${round(options.baseY)} Z`
    } else {
      path += ` L${round(x + width)} ${round(top)} L${round(x + width)} ${round(options.baseY)} Z`
    }
    parts.push(`<path d="${path}" fill="${options.fill}" opacity="${options.opacity}"${options.windows ? ` stroke="${p.haze}" stroke-width="1.2" stroke-opacity="0.3"` : ''}/>`)
    if (notches > 0.86) {
      parts.push(`<rect x="${round(x + width * 0.5)}" y="${round(top - between(rnd, 40, 110))}" width="2" height="110" fill="${options.fill}" opacity="${options.opacity}"/>`)
      parts.push(`<circle cx="${round(x + width * 0.5)}" cy="${round(top - between(rnd, 40, 110))}" r="2.2" fill="${p.accent}" opacity="0.8"/>`)
    }
    if (options.windows && rnd() > 0.15) {
      const cols = Math.max(2, Math.floor(width / 18))
      const rows = Math.max(3, Math.floor(height / 26))
      const lit = variant === 'normal' || variant === 'dawn' ? 0.3 : variant === 'blackout' ? 0.012 : 0.16
      const win: string[] = []
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          if (rnd() > lit) continue
          const wx = x + 9 + c * ((width - 18) / cols)
          const wy = top + 16 + r * ((height - 26) / rows)
          const color = variant === 'blackout' || variant === 'emergency'
            ? (rnd() > 0.5 ? '#ff4b3a' : p.window)
            : p.window
          win.push(`<rect x="${round(wx)}" y="${round(wy)}" width="4.4" height="6.2" fill="${color}" opacity="${round(between(rnd, 0.35, 0.95))}"/>`)
        }
      }
      parts.push(`<g>${win.join('')}</g>`)
    }
    x += width + between(rnd, 2, 12)
  }
  return `<g>${parts.join('')}</g>`
}

/** Back-view standing silhouette with a rim light. */
function personStanding(x: number, y: number, scale: number, p: Palette, lean = 0, hero = false): string {
  const body = `<path d="M-26 -122 C-37 -94 -40 -56 -35 -18 L-26 8 L-9 8 L-6 -24 L-3 92 L14 92 L16 -10 L22 92 L40 92 L38 -28 L44 8 L53 8 L55 -24 C57 -66 49 -102 30 -124 Z" fill="${p.person}"/>`
  const head = `<circle cx="2" cy="-156" r="24" fill="${p.person}"/><path d="M-17 -146 C-8 -135 12 -135 20 -148 L20 -170 C8 -182 -12 -180 -20 -166 Z" fill="${p.person}"/>`
  const scarf = hero ? `<path d="M-23 -134 C-12 -125 10 -125 23 -134 L19 -109 C7 -101 -7 -101 -19 -109 Z" fill="${p.accent}"/><path d="M11 -114 L23 -68 L7 -64 L-2 -110 Z" fill="${p.accent}" opacity="0.9"/>` : ''
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale}) rotate(${lean})">
    <g fill="${p.accent}" opacity="0.26" transform="translate(-2 -1)">
      <circle cx="2" cy="-156" r="24"/><path d="M-26 -122 C-37 -94 -40 -56 -35 -18 L-26 8 L-9 8 L-6 -24 L-3 92 L14 92 L16 -10 L22 92 L40 92 L38 -28 L44 8 L53 8 L55 -24 C57 -66 49 -102 30 -124 Z"/>
    </g>
    ${body}${scarf}${head}
  </g>`
}

/** Seated silhouette: shoulders hunched, knees forward. */
function personSitting(x: number, y: number, scale: number, p: Palette, hero = false): string {
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})">
    <g fill="${p.accent}" opacity="0.24" transform="translate(-2 -2)">
      <circle cx="-4" cy="-108" r="23"/>
      <path d="M-26 -82 C-48 -62 -54 -18 -40 14 L-78 30 L-68 52 L-18 42 L8 30 L30 52 L44 36 L26 8 L18 -40 C10 -72 -6 -86 -26 -82 Z"/>
    </g>
    <circle cx="-4" cy="-108" r="23" fill="${p.person}"/>
    <path d="M-26 -82 C-48 -62 -54 -18 -40 14 L-78 30 L-68 52 L-18 42 L8 30 L30 52 L44 36 L26 8 L18 -40 C10 -72 -6 -86 -26 -82 Z" fill="${p.person}"/>
    <path d="M-36 -52 L-12 12 L-2 8 L-22 -58 Z" fill="${p.person}"/>
    ${hero ? `<path d="M-32 -93 C-18 -82 4 -82 22 -95 L19 -69 C4 -61 -12 -62 -25 -74 Z" fill="${p.accent}"/><path d="M12 -78 L24 -36 L8 -32 L-2 -73 Z" fill="${p.accent}" opacity="0.9"/>` : ''}
  </g>`
}

/** Sitting figure seen from behind on a ledge. */
function personLedge(x: number, y: number, scale: number, p: Palette, hero = false): string {
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})">
    <g fill="${p.accent}" opacity="0.24" transform="translate(-2 -1)">
      <circle cx="0" cy="-118" r="24"/>
      <path d="M-30 -94 C-54 -78 -58 -30 -44 4 L-34 22 L-14 18 L-10 -18 L2 24 L50 24 L54 8 L30 -6 L26 -52 C18 -82 4 -98 -30 -94 Z"/>
    </g>
    <circle cx="0" cy="-118" r="24" fill="${p.person}"/>
    <path d="M-30 -94 C-54 -78 -58 -30 -44 4 L-34 22 L-14 18 L-10 -18 L2 24 L50 24 L54 8 L30 -6 L26 -52 C18 -82 4 -98 -30 -94 Z" fill="${p.person}"/>
    <path d="M-44 2 L-52 42 L-38 44 L-30 10 Z" fill="${p.person}"/>
    ${hero ? `<path d="M-25 -100 C-12 -91 6 -91 23 -102 L20 -78 C5 -69 -10 -70 -22 -82 Z" fill="${p.accent}"/><path d="M12 -84 L22 -48 L7 -44 L-2 -80 Z" fill="${p.accent}" opacity="0.9"/>` : ''}
  </g>`
}

function cat(x: number, y: number, scale: number, p: Palette): string {
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})" fill="${p.person}">
    <ellipse cx="0" cy="0" rx="36" ry="20"/>
    <circle cx="26" cy="-16" r="14"/>
    <path d="M16 -24 L12 -38 L22 -30 Z"/><path d="M33 -27 L38 -40 L41 -27 Z"/>
    <path d="M-34 -2 C-56 -6 -62 -26 -54 -38 C-50 -28 -48 -18 -32 -14 Z"/>
  </g>`
}

function candle(x: number, y: number, scale: number, p: Palette): string {
  const flame = `<ellipse cx="0" cy="-46" rx="8" ry="18" fill="#ffd9a0"/><ellipse cx="0" cy="-42" rx="4" ry="10" fill="#fff6dd"/>`
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})">
    <circle cx="0" cy="-52" r="130" fill="url(#candleGlow)"/>
    <rect x="-11" y="-36" width="22" height="52" rx="4" fill="#e9dcc2"/>
    <rect x="-9" y="-34" width="7" height="46" rx="3" fill="#fff3d9" opacity="0.5"/>
    ${flame}
    <ellipse cx="0" cy="18" rx="34" ry="7" fill="${p.ink}" opacity="0.55"/>
  </g>`
}

function mug(x: number, y: number, scale: number, p: Palette): string {
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})" fill="${p.ink4}">
    <rect x="-22" y="-26" width="44" height="44" rx="7"/>
    <path d="M22 -16 C40 -16 40 8 22 8" stroke="${p.ink4}" stroke-width="7" fill="none"/>
    <ellipse cx="0" cy="-26" rx="22" ry="6" fill="${p.ink3}"/>
    <path d="M-8 -38 C-14 -52 -2 -56 -8 -70" stroke="${p.haze}" stroke-width="3" fill="none" opacity="0.35"/>
  </g>`
}

/** City rooftop foreground: ledge, railing, utility boxes, optional water tank. */
function rooftop(env: Env, person: boolean): string {
  const { p } = env
  const parts: string[] = []
  parts.push(`<rect x="0" y="1580" width="${WIDTH}" height="340" fill="${p.ink}"/>`)
  parts.push(`<rect x="0" y="1570" width="${WIDTH}" height="12" fill="${p.ink4}"/>`)
  parts.push(`<g stroke="${p.ink4}" stroke-width="5" opacity="0.9">
    <line x1="0" y1="1450" x2="${WIDTH}" y2="1450"/>
    <line x1="0" y1="1512" x2="${WIDTH}" y2="1512"/>
    ${Array.from({ length: 10 }, (_, i) => `<line x1="${60 + i * 108}" y1="1440" x2="${60 + i * 108}" y2="1580"/>`).join('')}
  </g>`)
  parts.push(`<g fill="${p.ink2}">
    <rect x="70" y="1470" width="120" height="110" rx="4"/>
    <rect x="82" y="1482" width="42" height="10" fill="${p.ink4}"/>
    <rect x="140" y="1482" width="30" height="30" rx="15" fill="${p.ink4}"/>
    <rect x="850" y="1430" width="150" height="150" rx="6"/>
    <rect x="870" y="1450" width="110" height="12" fill="${p.ink4}"/>
  </g>`)
  if (env.props.has('water-tower')) {
    parts.push(`<g fill="${p.ink2}">
      <rect x="920" y="1180" width="80" height="250"/>
      <ellipse cx="960" cy="1180" rx="70" ry="22" fill="${p.ink3}"/>
      <rect x="900" y="1200" width="120" height="14" fill="${p.ink4}"/>
      <path d="M920 1430 L940 1580 M1000 1430 L980 1580" stroke="${p.ink4}" stroke-width="8"/>
    </g>`)
  }
  if (person) parts.push(personLedge(610, 1550, 1.1, p, env.props.has('hero')))
  if (env.props.has('cat')) parts.push(cat(400, 1585, 0.8, p))
  return parts.join('')
}

/** Three-layer skyline for city, room-window, street and rooftop scenes. */
function cityLayers(env: Env, baseY = 1430): string {
  const { p } = env
  return [
    skyline(env, { baseY: baseY - 180, minHeight: 180, maxHeight: 480, fill: p.ink3, opacity: 0.55, windows: false, seedOffset: 1, spread: 0.9 }),
    skyline(env, { baseY: baseY - 40, minHeight: 300, maxHeight: 760, fill: p.ink2, opacity: 0.82, windows: true, seedOffset: 2, spread: 0.75 }),
    skyline(env, { baseY: baseY + 120, minHeight: 380, maxHeight: 900, fill: p.ink, opacity: 0.95, windows: true, seedOffset: 3, spread: 0.55 }),
    `<rect y="${baseY - 200}" width="${WIDTH}" height="420" fill="url(#haze)"/>`,
  ].join('')
}

function powerLines(env: Env): string {
  return `<g stroke="${env.p.ink}" stroke-width="4" opacity="0.9" fill="none">
    <path d="M-20 1150 C260 1210 760 1210 1120 1150"/>
    <path d="M-20 1190 C260 1250 760 1250 1120 1190"/>
    <path d="M120 1030 L120 1330 M960 1030 L960 1330"/>
  </g>`
}

function cityScene(env: Env): string {
  const { p } = env
  const isRooftop = env.scene.set === 'rooftop'
  const parts: string[] = [sky(env), cityLayers(env, isRooftop ? 1380 : 1430)]
  if (env.props.has('plane')) {
    parts.push(`<g fill="${p.moon}" opacity="0.9"><circle cx="240" cy="330" r="3"/><rect x="238" y="332" width="20" height="1.5"/><circle cx="268" cy="338" r="1.6" opacity="0.6"/></g>`)
  }
  if (env.props.has('power-lines')) parts.push(powerLines(env))
  parts.push(atmosphere(env))
  if (env.variant === 'blackout' || env.variant === 'emergency') {
    parts.push(`<circle cx="150" cy="1460" r="22" fill="${p.accent}" opacity="0.15"/><circle cx="150" cy="1460" r="4" fill="${p.accent}"/>`)
    parts.push(`<circle cx="900" cy="1400" r="2" fill="#ff5b4a" opacity="0.8"/>`)
  }
  if (env.props.has('fog')) parts.push(`<rect y="1200" width="${WIDTH}" height="700" fill="url(#fog)"/>`)
  if (env.variant === 'rain' || env.props.has('rain')) parts.push(rain(env))
  if (env.props.has('embers')) parts.push(particles(env, '#ffb347', 50))
  if (isRooftop) {
    parts.push(rooftop(env, env.props.has('person') || env.props.has('hero')))
  } else {
    parts.push(`<rect y="1640" width="${WIDTH}" height="280" fill="${p.ink}"/>`)
    parts.push(`<rect y="1632" width="${WIDTH}" height="10" fill="${p.ink4}" opacity="0.8"/>`)
    if (env.props.has('person') || env.props.has('hero')) parts.push(personStanding(760, 1630, 0.95, p, 0, env.props.has('hero')))
    if (env.props.has('cat')) parts.push(cat(350, 1650, 0.7, p))
  }
  return parts.join('')
}

function rain(env: Env): string {
  const drops: string[] = []
  for (let i = 0; i < 90; i += 1) {
    const x = between(env.rnd, -100, WIDTH + 100)
    const y = between(env.rnd, 200, HEIGHT)
    const len = between(env.rnd, 40, 130)
    drops.push(`<line x1="${round(x)}" y1="${round(y)}" x2="${round(x - len * 0.32)}" y2="${round(y + len)}" stroke="${env.p.haze}" stroke-width="${round(between(env.rnd, 1, 2.4))}" opacity="${round(between(env.rnd, 0.08, 0.28))}"/>`)
  }
  return `<g>${drops.join('')}</g>`
}

function particles(env: Env, color: string, count: number): string {
  const dots: string[] = []
  for (let i = 0; i < count; i += 1) {
    const x = between(env.rnd, 0, WIDTH)
    const y = between(env.rnd, 250, 1550)
    const r = between(env.rnd, 1, 4)
    dots.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${color}" opacity="${round(between(env.rnd, 0.1, 0.6))}"/>`)
  }
  return `<g>${dots.join('')}</g>`
}

function roomScene(env: Env): string {
  const { p } = env
  const parts: string[] = []
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink3}"/>`)
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#roomWall)"/>`)
  // A cold city window and a warm candle are the two light sources of the room.
  const wx = 150
  const wy = 300
  const ww = 780
  const wh = 880
  parts.push(`<g clip-path="url(#windowClip)"><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="${p.ink2}"/>${cityLayers(env, wy + wh - 40)}</g>`)
  parts.push(`<rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="none" stroke="${p.ink}" stroke-width="26"/>`)
  parts.push(`<line x1="${wx + ww / 2}" y1="${wy}" x2="${wx + ww / 2}" y2="${wy + wh}" stroke="${p.ink}" stroke-width="16"/>`)
  parts.push(`<line x1="${wx}" y1="${wy + wh * 0.58}" x2="${wx + ww}" y2="${wy + wh * 0.58}" stroke="${p.ink}" stroke-width="12"/>`)
  // The window casts a faint blue pool onto the floor.
  parts.push(`<path d="M150 1180 L930 1180 L1010 1460 L80 1460 Z" fill="url(#moonBeam)" opacity="0.32"/>`)
  // Curtains and sill.
  parts.push(`<path d="M40 240 C120 460 100 940 20 1320 L180 1320 C205 900 215 500 180 240 Z" fill="${p.ink2}"/>`)
  parts.push(`<path d="M1040 240 C960 460 980 940 1060 1320 L900 1320 C875 900 865 500 900 240 Z" fill="${p.ink2}"/>`)
  parts.push(`<rect x="${wx - 50}" y="${wy + wh}" width="${ww + 100}" height="26" fill="${p.ink4}"/>`)
  // Floor, rug and furniture.
  parts.push(`<rect y="1290" width="${WIDTH}" height="630" fill="${p.floor}"/>`)
  parts.push(`<rect y="1270" width="${WIDTH}" height="24" fill="${p.ink4}"/>`)
  parts.push(`<ellipse cx="560" cy="1690" rx="430" ry="150" fill="${p.ink2}" opacity="0.9"/>`)
  parts.push(`<g transform="translate(640 1180)"><rect width="380" height="180" rx="24" fill="${p.ink2}"/><rect x="20" y="30" width="340" height="70" rx="18" fill="${p.ink3}"/><rect x="-20" y="150" width="420" height="70" rx="16" fill="${p.ink2}"/></g>`)
  parts.push(`<g transform="translate(110 1290)"><rect width="430" height="34" rx="8" fill="${p.ink4}"/><rect x="50" y="34" width="20" height="130" fill="${p.ink3}"/><rect x="360" y="34" width="20" height="130" fill="${p.ink3}"/></g>`)
  if (env.props.has('plant')) {
    parts.push(`<g fill="${p.foliage}"><path d="M120 1240 C80 1150 100 1060 150 1030 C150 1110 150 1170 120 1240 Z"/><path d="M140 1240 C120 1140 160 1050 210 1040 C190 1110 180 1180 140 1240 Z"/><path d="M110 1240 C60 1200 40 1130 60 1080 C100 1140 130 1190 110 1240 Z"/></g>
    <path d="M70 1240 L180 1240 L168 1340 L82 1340 Z" fill="${p.ink4}"/>`)
  }
  if (env.props.has('tv')) {
    parts.push(`<rect x="760" y="760" width="210" height="120" rx="8" fill="${p.ink}"/><rect x="768" y="768" width="194" height="104" rx="4" fill="${p.windowDim}" opacity="0.9"/>
    <rect x="768" y="768" width="194" height="104" rx="4" fill="url(#tvNoise)" opacity="0.25"/>`)
  }
  // Candle pool before the person so the rim reads against it.
  parts.push(`<ellipse cx="360" cy="1370" rx="260" ry="190" fill="url(#candleGlow)" opacity="0.75"/>`)
  if (env.props.has('suitcase')) {
    parts.push(`<g transform="translate(80 1340) rotate(-4)"><rect width="168" height="108" rx="12" fill="${p.ink4}" stroke="${p.accent}" stroke-opacity="0.4" stroke-width="2"/><rect x="60" y="-18" width="48" height="20" rx="7" fill="${p.ink3}"/><rect x="18" y="30" width="132" height="4" fill="${p.ink2}"/><rect x="18" y="70" width="60" height="8" rx="4" fill="${p.accent}" opacity="0.5"/></g>`)
  }
  if (env.props.has('person') || env.props.has('hero')) parts.push(personSitting(800, 1335, 1.02, p, env.props.has('hero')))
  if (env.props.has('candle')) parts.push(candle(360, 1360, 1.35, p))
  if (env.props.has('mug')) parts.push(mug(470, 1385, 0.75, p))
  if (env.props.has('cat')) parts.push(cat(250, 1440, 0.7, p))
  if (env.props.has('rain')) parts.push(rain(env))
  parts.push(atmosphere(env))
  if (env.props.has('embers')) parts.push(particles(env, '#ffb347', 30))
  return parts.join('')
}

function streetScene(env: Env): string {
  const { p } = env
  const blackout = env.variant === 'blackout' || env.variant === 'emergency'
  const parts: string[] = [sky(env)]
  // The city sits behind the street; the foreground stays open for the viewer.
  parts.push(skyline(env, { baseY: 1180, minHeight: 280, maxHeight: 760, fill: p.ink2, opacity: 0.96, windows: true, seedOffset: 8, spread: 0.82 }))
  parts.push(`<rect y="1120" width="${WIDTH}" height="280" fill="url(#haze)"/>`)
  // Sidewalk, curb, road.
  parts.push(`<rect y="1310" width="${WIDTH}" height="170" fill="${p.ink3}"/>`)
  parts.push(`<rect y="1302" width="${WIDTH}" height="10" fill="${p.ink4}"/>`)
  parts.push(`<rect y="1472" width="${WIDTH}" height="14" fill="${p.ink4}"/>`)
  parts.push(`<rect y="1486" width="${WIDTH}" height="434" fill="${p.road}"/>`)
  parts.push(`<g stroke="${p.window}" stroke-width="4" opacity="0.16" stroke-dasharray="36 44"><line x1="0" y1="1790" x2="1080" y2="1790"/></g>`)
  // Wet reflections.
  parts.push(`<g opacity="0.12"><rect x="170" y="1490" width="10" height="380" fill="${p.window}"/><rect x="912" y="1490" width="10" height="380" fill="${p.window}"/></g>`)
  // Street lamps with pools and cones.
  for (const x of [200, 900]) {
    parts.push(`<g><rect x="${x - 5}" y="900" width="10" height="470" fill="${p.ink}"/><path d="M${x - 5} 908 C${x - 5} 868 ${x + 50} 858 ${x + 60} 906" stroke="${p.ink}" stroke-width="9" fill="none"/>
      <circle cx="${x + 60}" cy="914" r="11" fill="${blackout ? p.ink4 : p.window}"/>`)
    if (!blackout) parts.push(`<circle cx="${x + 60}" cy="914" r="92" fill="url(#lampGlow)"/><path d="M${x + 42} 926 L${x + 78} 926 L${x + 240} 1480 L${x - 140} 1480 Z" fill="url(#beamGradient)" opacity="0.26"/>`)
    parts.push('</g>')
  }
  // Car in the foreground, heading left.
  if (env.props.has('car')) {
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
    </g>`)
  }
  if (env.props.has('person') || env.props.has('hero')) parts.push(personStanding(780, 1390, 0.9, p, -2, env.props.has('hero')))
  if (env.props.has('cat')) parts.push(cat(430, 1370, 0.65, p))
  if (env.props.has('rain')) parts.push(rain(env))
  if (env.props.has('fog')) parts.push(`<rect y="1150" width="${WIDTH}" height="700" fill="url(#fog)"/>`)
  parts.push(atmosphere(env))
  return parts.join('')
}
function candleScene(env: Env): string {
  const { p } = env
  const parts: string[] = []
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink}"/>`)
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#candleRoom)"/>`)
  // Out-of-focus city bokeh behind the table.
  const bokeh: string[] = []
  for (let i = 0; i < 26; i += 1) {
    const x = between(env.rnd, 60, 1020)
    const y = between(env.rnd, 260, 1020)
    const r = between(env.rnd, 8, 34)
    bokeh.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${p.window}" opacity="${round(between(env.rnd, 0.05, 0.18))}"/>`)
  }
  parts.push(`<g filter="url(#softBlur)">${bokeh.join('')}</g>`)
  // Window frame silhouette, no sharp detail: this is a close-up world.
  parts.push(`<g opacity="0.55"><rect x="60" y="220" width="380" height="620" fill="${p.ink2}"/><rect x="70" y="230" width="360" height="600" fill="url(#candleWindow)"/><line x1="250" y1="230" x2="250" y2="830" stroke="${p.ink}" stroke-width="14"/></g>`)
  // Table.
  parts.push(`<rect y="1000" width="${WIDTH}" height="920" fill="${p.floor}"/>`)
  parts.push(`<rect y="986" width="${WIDTH}" height="18" fill="${p.ink4}"/>`)
  parts.push(`<g transform="translate(70 1030) rotate(-3)"><rect width="320" height="54" rx="5" fill="${p.ink3}"/><rect y="10" width="320" height="7" fill="${p.ink4}"/></g>`)
  parts.push(`<g transform="translate(790 860) rotate(4)"><rect width="180" height="220" rx="5" fill="${p.ink4}"/><rect x="14" y="14" width="152" height="156" fill="${p.ink3}"/><circle cx="72" cy="76" r="21" fill="${p.haze}" opacity="0.24"/><path d="M32 142 L90 76 L138 142 Z" fill="${p.haze}" opacity="0.18"/></g>`)
  parts.push(`<circle cx="540" cy="1000" r="760" fill="url(#candleGlow)" opacity="0.82"/>`)
  parts.push(candle(540, 1270, 2.5, p))
  if (env.props.has('mug')) parts.push(mug(750, 1300, 1.2, p))
  if (env.props.has('hands')) {
    // Two cupped hands at the table edge, close enough to feel the flame.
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
    </g>`)
  }
  if (env.props.has('cat')) parts.push(cat(250, 1450, 1.0, p))
  parts.push(particles(env, '#ffb347', 34))
  parts.push(atmosphere(env))
  return parts.join('')
}

function corridorScene(env: Env): string {
  const { p } = env
  const parts: string[] = []
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink}"/>`)
  // Perspective walls/ceiling/floor.
  parts.push(`<path d="M0 0 L1080 0 L640 760 L440 760 Z" fill="${p.ink2}"/>`)
  parts.push(`<path d="M0 1920 L1080 1920 L640 1080 L440 1080 Z" fill="${p.floor}"/>`)
  parts.push(`<path d="M0 0 L440 760 L440 1080 L0 1920 Z" fill="${p.ink3}"/>`)
  parts.push(`<path d="M1080 0 L640 760 L640 1080 L1080 1920 Z" fill="${p.ink3}"/>`)
  // Doors on both walls.
  for (let i = 0; i < 4; i += 1) {
    const t = i / 4
    const x = 440 * t
    const yTop = 760 * t
    const yBottom = 1080 + 840 * t
    parts.push(`<path d="M${round(x)} ${round(yTop)} L${round(x + 130 - i * 18)} ${round(yTop + 46)} L${round(x + 130 - i * 18)} ${round(yBottom - 40)} L${round(x)} ${round(yBottom)} Z" fill="${i === 2 ? p.ink4 : p.ink2}" opacity="0.95"/>`)
    parts.push(`<rect x="${round(x + 16)}" y="${round(yTop + 34)}" width="5" height="${round((yBottom - yTop) * 0.28)}" fill="${p.accent}" opacity="0.4"/>`)
  }
  // End door with emergency light spill.
  parts.push(`<rect x="440" y="740" width="200" height="360" fill="${p.ink4}"/>`)
  parts.push(`<rect x="460" y="770" width="160" height="300" fill="${p.accent}" opacity="0.12"/>`)
  parts.push(`<circle cx="540" cy="760" r="120" fill="url(#emergencyGlow)"/>`)
  parts.push(`<rect x="450" y="700" width="56" height="26" rx="4" fill="#ff3b30" opacity="0.85"/><rect x="514" y="700" width="56" height="26" rx="4" fill="#ff3b30" opacity="0.5"/>`)
  // Emergency wall light and beam.
  parts.push(`<g transform="translate(870 560)"><circle r="14" fill="${p.accent}"/><circle r="140" fill="url(#emergencyGlow)"/><path d="M-10 10 L10 10 L210 820 L-160 760 Z" fill="url(#beamGradient)" opacity="0.16"/></g>`)
  if (env.props.has('alarm')) parts.push(`<g transform="translate(930 380)"><rect x="-26" y="-18" width="52" height="36" rx="8" fill="${p.ink4}"/><circle cx="0" cy="0" r="10" fill="${p.accent}"/></g>`)
  if (env.props.has('person') || env.props.has('hero')) parts.push(personStanding(540, 1100, 0.9, p, 0, env.props.has('hero')))
  parts.push(atmosphere(env))
  return parts.join('')
}

function dawnScene(env: Env): string {
  const { p } = env
  const parts: string[] = [sky(env)]
  const sunX = 540
  const sunY = 1010
  parts.push(`<circle cx="${sunX}" cy="${sunY}" r="420" fill="url(#sunGlow)"/>`)
  parts.push(`<circle cx="${sunX}" cy="${sunY}" r="110" fill="${p.moon}" opacity="0.95"/>`)
  parts.push(`<circle cx="${sunX}" cy="${sunY}" r="92" fill="#fff4d6" opacity="0.8"/>`)
  parts.push(skyline(env, { baseY: 1310, minHeight: 260, maxHeight: 560, fill: p.ink3, opacity: 1, windows: true, seedOffset: 12, spread: 0.9 }))
  // Foreground hill.
  parts.push(`<path d="M0 1390 C220 1280 360 1320 520 1400 C700 1488 900 1420 1080 1340 L1080 1920 L0 1920 Z" fill="${p.ink2}"/>`)
  parts.push(`<path d="M0 1450 C280 1370 460 1450 640 1510 C820 1570 980 1510 1080 1460 L1080 1920 L0 1920 Z" fill="${p.ink}"/>`)
  if (env.props.has('birds')) {
    parts.push(`<g stroke="${p.ink}" stroke-width="3" fill="none" opacity="0.65">
      <path d="M300 620 q14 -14 28 0 q14 -14 28 0"/><path d="M380 560 q10 -10 20 0 q10 -10 20 0"/><path d="M690 680 q12 -12 24 0 q12 -12 24 0"/>
    </g>`)
  }
  if (env.props.has('mother')) parts.push(personStanding(870, 1430, 1.28, p))
  if (env.props.has('person') || env.props.has('hero')) parts.push(personStanding(env.props.has('mother') ? 680 : 770, 1440, env.props.has('mother') ? 1.5 : 1.32, p, 0, env.props.has('hero')))
  if (env.props.has('cat')) parts.push(cat(260, 1500, 0.7, p))
  parts.push(atmosphere(env))
  return parts.join('')
}

function abstractScene(env: Env): string {
  const { p } = env
  const parts: string[] = []
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink}"/>`)
  parts.push(`<circle cx="540" cy="820" r="680" fill="url(#abstractGlow)"/>`)
  parts.push(`<g fill="none" stroke="${p.accent}" opacity="0.14">
    <circle cx="540" cy="820" r="240"/><circle cx="540" cy="820" r="360"/><circle cx="540" cy="820" r="500"/>
  </g>`)
  parts.push(skyline(env, { baseY: 1700, minHeight: 120, maxHeight: 340, fill: p.ink2, opacity: 0.7, windows: true, seedOffset: 21, spread: 0.8 }))
  parts.push(particles(env, p.accent, 70))
  if (env.props.has('person') || env.props.has('hero')) parts.push(personStanding(540, 1480, 1.15, p, 0, env.props.has('hero')))
  parts.push(atmosphere(env))
  return parts.join('')
}

const DEFAULT_HERO_PROPS: Record<string, string[]> = {
  city: ['moon', 'stars', 'hero', 'power-lines'],
  street: ['streetlamp', 'rain', 'hero'],
  room: ['hero', 'candle', 'plant'],
  rooftop: ['moon', 'stars', 'hero', 'antenna'],
  candle: ['mug', 'photo'],
  corridor: ['emergency', 'hero'],
  dawn: ['sun', 'birds', 'hero'],
  abstract: ['particles'],
  portrait: ['hero'],
}

/** Intimate chest-up portrait; the set that makes the viewer feel close. */
function portraitScene(env: Env): string {
  const { p } = env
  const parts: string[] = []
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${p.ink}"/>`)
  parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#portraitRoom)"/>`)
  const bokeh: string[] = []
  for (let i = 0; i < 22; i += 1) {
    const x = between(env.rnd, 40, 1040)
    const y = between(env.rnd, 120, 760)
    const r = between(env.rnd, 10, 46)
    bokeh.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${p.window}" opacity="${round(between(env.rnd, 0.04, 0.14))}"/>`)
  }
  parts.push(`<g filter="url(#softBlur)">${bokeh.join('')}</g>`)
  // Window cross bars behind the shoulder.
  parts.push(`<g opacity="0.35"><rect x="60" y="150" width="960" height="760" fill="none" stroke="${p.ink4}" stroke-width="22"/><line x1="540" y1="150" x2="540" y2="910" stroke="${p.ink4}" stroke-width="14"/><line x1="60" y1="560" x2="1020" y2="560" stroke="${p.ink4}" stroke-width="14"/></g>`)
  parts.push(`<circle cx="540" cy="1320" r="620" fill="url(#candleGlow)" opacity="0.45"/>`)
  parts.push(`<g transform="translate(540 900)">
    <path d="M-250 610 C-258 300 -200 110 -95 35 L95 35 C200 110 258 300 250 610 Z" fill="${p.person}"/>
    <rect x="-48" y="-155" width="96" height="120" fill="${p.person}"/>
    <ellipse cx="0" cy="-230" rx="120" ry="145" fill="${p.person}"/>
    <path d="M-126 -250 C-110 -390 110 -392 132 -250 L112 -130 C78 -198 -78 -198 -112 -130 Z" fill="${p.person}"/>
    ${env.props.has('hero') ? `<path d="M-150 -92 C-70 -34 70 -34 150 -92 L136 6 C62 55 -62 55 -136 6 Z" fill="${p.accent}"/><path d="M80 -6 L124 235 L56 252 L14 38 Z" fill="${p.accent}" opacity="0.9"/>` : ''}
    <path d="M-250 610 C-258 300 -200 110 -95 35" fill="none" stroke="${p.accent}" stroke-width="4" opacity="0.26"/>
    <path d="M-126 -250 C-110 -390 110 -392 132 -250" fill="none" stroke="${p.accent}" stroke-width="3" opacity="0.2"/>
  </g>`)
  parts.push(atmosphere(env))
  parts.push(particles(env, '#ffb347', 24))
  return parts.join('')
}

const SETS: Record<string, (env: Env) => string> = {
  city: cityScene,
  rooftop: cityScene,
  street: streetScene,
  room: roomScene,
  candle: candleScene,
  corridor: corridorScene,
  dawn: dawnScene,
  abstract: abstractScene,
  portrait: portraitScene,
}

const DEFAULT_PROPS: Record<string, string[]> = {
  city: ['moon', 'stars', 'person', 'power-lines'],
  street: ['streetlamp', 'rain'],
  room: ['person', 'candle', 'plant'],
  rooftop: ['moon', 'stars', 'person', 'antenna'],
  candle: ['mug', 'photo'],
  corridor: ['emergency', 'person'],
  dawn: ['sun', 'birds', 'person'],
  abstract: ['particles'],
  portrait: ['person'],
}

/** Paint one scene to an SVG document. */
export function renderSceneSvg(scene: Scene, project: Project): string {
  const palette: Palette = PALETTE_MAP[scene.palette] ?? PALETTE_MAP[project.palette] ?? PALETTE_MAP.midnight
  const variant = (scene.variant ?? 'normal').toLowerCase()
  const day = scene.set === 'dawn' || variant === 'dawn'
  const defaults = project.protagonist === undefined ? DEFAULT_PROPS[scene.set] : DEFAULT_HERO_PROPS[scene.set] ?? DEFAULT_PROPS[scene.set]
  const props = new Set(scene.props ?? defaults ?? [])
  const env: Env = {
    w: WIDTH,
    h: HEIGHT,
    p: palette,
    rnd: mulberry32(hashSeed(`${project.id}/${scene.id}/${scene.set}/${variant}`)),
    scene,
    variant,
    props,
    day,
  }
  const draw = SETS[scene.set] ?? abstractScene
  const art = draw(env)
  const vignette = `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#vignette)"/>`
  const safeTop = `<rect width="${WIDTH}" height="240" fill="url(#topFade)"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    ${linear('sky', [[0, palette.skyTop], [0.42, palette.skyMid], [0.78, palette.skyBottom], [1, palette.ink]])}
    ${linear('horizonGlow', [[0, palette.glow, 0], [0.45, palette.glow, 0.06], [0.62, palette.glow, 0.14], [1, palette.ink, 0]])}
    ${linear('haze', [[0, palette.haze, 0], [0.5, palette.haze, 0.18], [1, palette.haze, 0]])}
    ${linear('bottomFade', [[0, palette.ink, 0], [0.45, palette.ink, 0.45], [1, palette.ink, 0.92]])}
    ${linear('topFade', [[0, palette.ink, 0.65], [1, palette.ink, 0]])}
    ${linear('roomWall', [[0, palette.ink3], [0.6, palette.ink2], [1, palette.ink]])}
    ${linear('candleRoom', [[0, palette.ink, 0.2], [0.55, palette.ink, 0.1], [1, palette.ink, 0.7]])}
    ${linear('beamGradient', [[0, palette.window, 0.28], [1, palette.window, 0]])}
    ${linear('tvNoise', [[0, palette.window], [0.4, palette.ink4], [0.7, palette.windowDim], [1, palette.ink2]])}
    ${glow('moonGlow', palette.moon, 0.25)}
    ${glow('candleGlow', '#ffbd6e', 0.66)}
    ${glow('lampGlow', palette.window, 0.35)}
    ${glow('emergencyGlow', palette.accent, 0.42)}
    ${glow('sunGlow', palette.glow, 0.38)}
    ${glow('abstractGlow', palette.accent, 0.2)}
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
</svg>`
}
