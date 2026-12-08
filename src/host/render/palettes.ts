/** Colour worlds for StoryReel scenes. Every set reads the same palette slots. */
import type { PaletteName } from '../../shared/types.ts'

export interface Palette {
  skyTop: string
  skyMid: string
  skyBottom: string
  glow: string
  accent: string
  ink: string
  ink2: string
  ink3: string
  ink4: string
  haze: string
  window: string
  windowDim: string
  moon: string
  person: string
  floor: string
  road: string
  foliage: string
}

const midnight: Palette = {
  skyTop: '#01030a',
  skyMid: '#050d1f',
  skyBottom: '#12294a',
  glow: '#ff9a5a',
  accent: '#ffb347',
  ink: '#02040a',
  ink2: '#050a15',
  ink3: '#081224',
  ink4: '#0d1b31',
  haze: '#3b587c',
  window: '#ffd08a',
  windowDim: '#2a3b55',
  moon: '#f6ecd4',
  person: '#010206',
  floor: '#050a12',
  road: '#080d16',
  foliage: '#0a1a16',
}

const noir: Palette = {
  skyTop: '#020203',
  skyMid: '#0a0b10',
  skyBottom: '#1b1d26',
  glow: '#d7d9e2',
  accent: '#ff5a4a',
  ink: '#010102',
  ink2: '#05060a',
  ink3: '#0a0c12',
  ink4: '#12151d',
  haze: '#4a5060',
  window: '#e8d3a4',
  windowDim: '#242833',
  moon: '#e9e9ef',
  person: '#010102',
  floor: '#030406',
  road: '#05060a',
  foliage: '#0b0f0e',
}

const ember: Palette = {
  skyTop: '#0b0402',
  skyMid: '#220b05',
  skyBottom: '#54220b',
  glow: '#ff7a2f',
  accent: '#ffb347',
  ink: '#0d0402',
  ink2: '#160704',
  ink3: '#210b06',
  ink4: '#2f120a',
  haze: '#7a3a1e',
  window: '#ffc37a',
  windowDim: '#4a2a1c',
  moon: '#ffd9a8',
  person: '#080201',
  floor: '#120603',
  road: '#170805',
  foliage: '#1f1209',
}

const cold: Palette = {
  skyTop: '#01050a',
  skyMid: '#04121c',
  skyBottom: '#0c2d3d',
  glow: '#62d6ff',
  accent: '#7fe3ff',
  ink: '#010609',
  ink2: '#031018',
  ink3: '#061a25',
  ink4: '#0a2533',
  haze: '#2c5d73',
  window: '#c9f3ff',
  windowDim: '#173543',
  moon: '#e8fbff',
  person: '#010407',
  floor: '#031017',
  road: '#041118',
  foliage: '#08201f',
}

const dawn: Palette = {
  skyTop: '#211334',
  skyMid: '#6e2f4d',
  skyBottom: '#f0925e',
  glow: '#ffc27a',
  accent: '#ffd08a',
  ink: '#120a1a',
  ink2: '#1b0f25',
  ink3: '#2a1730',
  ink4: '#3a2038',
  haze: '#b46a72',
  window: '#ffe4b0',
  windowDim: '#5e3a48',
  moon: '#fff1cf',
  person: '#0d0612',
  floor: '#180d20',
  road: '#1c0f22',
  foliage: '#2a1a2c',
}

const emergency: Palette = {
  skyTop: '#030101',
  skyMid: '#0d0303',
  skyBottom: '#230707',
  glow: '#ff2b2b',
  accent: '#ff5b4a',
  ink: '#050101',
  ink2: '#0d0303',
  ink3: '#150404',
  ink4: '#210707',
  haze: '#6b1a1a',
  window: '#ff7b66',
  windowDim: '#3a1515',
  moon: '#ffb0a0',
  person: '#020101',
  floor: '#0a0202',
  road: '#0c0202',
  foliage: '#1a0707',
}

export const PALETTE_MAP: Record<PaletteName, Palette> = {
  midnight,
  noir,
  ember,
  cold,
  dawn,
  emergency,
}
