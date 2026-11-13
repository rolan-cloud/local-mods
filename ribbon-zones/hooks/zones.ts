// Context zones: SMART, EDGE, DUMB. Pure: nothing here touches the engine.
//
// Added by Rolan Sanchez to a copy of ribbon (MIT, github.com/kkoo95/claude-mods).
// The zone comes from absolute tokens, never the percentage: a 1M window at 24%
// is already 241K tokens, past where instruction-following starts to slip.
// The thresholds are a rule of thumb (debated), so they are config values.

import { BG, INK, LINE, MUTED, TEXT, svgDoc, tok } from './cache-art'

export type Zone = 'smart' | 'edge' | 'dumb'
export type Limits = { smartUntil: number; dumbFrom: number }

export const DEFAULT_LIMITS: Limits = { smartUntil: 125_000, dumbFrom: 150_000 }

export const ZONE_HUE: Record<Zone, string> = { smart: '#5fbf6a', edge: '#e0a33a', dumb: '#d9534f' }
export const ZONE_WORD: Record<Zone, string> = { smart: 'SMART', edge: 'EDGE', dumb: 'DUMB' }
export const ZONE_INK = INK

export const ZONE_ADVICE: Record<Zone, string> = {
  smart: 'Keep going. The model is still paying close attention.',
  edge: 'Finish this step, then write a handoff note.',
  dumb: 'Start fresh: run /clear (after a handoff note) or /compact.',
}

/** Reads the two thresholds from the mod's options, falling back to the defaults for anything missing or odd. */
export const limitsOf = (options: Record<string, unknown> | undefined): Limits => {
  const num = (v: unknown): number | null => {
    const n = typeof v === 'string' ? Number(v) : v
    return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.round(n) : null
  }
  const smartUntil = num(options?.['smartUntil']) ?? DEFAULT_LIMITS.smartUntil
  const dumbFrom = num(options?.['dumbFrom']) ?? DEFAULT_LIMITS.dumbFrom
  return { smartUntil, dumbFrom: Math.max(dumbFrom, smartUntil) }
}

/** Under smartUntil is SMART, smartUntil to dumbFrom is EDGE, above dumbFrom is DUMB. */
export const zoneOf = (tokens: number, l: Limits): Zone => (tokens < l.smartUntil ? 'smart' : tokens <= l.dumbFrom ? 'edge' : 'dumb')

/** The illustrative "pull of your first instruction": 100 at the start, 50 at 50K tokens. Not a measurement. */
export const pullAt = (tokens: number): number => 100 / (1 + Math.max(0, tokens) / 50_000)

export type ZoneView = { tokens: number; window: number; limits: Limits }

/** The zone panel: the token bar with its three bands, the advice, and the pull curve. */
export const zoneCardSvg = (v: ZoneView, W: number): { source: string; w: number; h: number; alt: string } => {
  const zone = zoneOf(v.tokens, v.limits)
  const hue = ZONE_HUE[zone]
  // The bar runs to the window, or past the dumb line when the window is unknown or smaller.
  const span = Math.max(v.window, v.limits.dumbFrom * 1.2, v.tokens, 1)
  const t = (x: number, y: number, s: string, o: { size?: number; w?: number; fill?: string; ls?: number; anchor?: string } = {}) =>
    `<text x="${x}" y="${y}" font-size="${o.size ?? 11}" font-weight="${o.w ?? 700}" fill="${o.fill ?? MUTED}"` +
    ` letter-spacing="${o.ls ?? 0}" text-anchor="${o.anchor ?? 'start'}">${s}</text>`

  const wide = W >= 760
  const pad = 13
  const barX = pad
  const barW = W - pad * 2
  const xOf = (n: number) => barX + (barW * Math.min(n, span)) / span

  let g = `<rect x="${pad}" y="0" width="${W - pad * 2}" height="1" fill="${LINE}"/>`
  // Header: label, zone chip, tokens.
  g += t(pad, 26, 'CONTEXT ZONE', { ls: 1.4 })
  const chipW = ZONE_WORD[zone].length * 9 + 16
  g += `<rect x="${pad + 104}" y="13" width="${chipW}" height="18" rx="6" fill="${hue}"/>`
  g += t(pad + 104 + chipW / 2, 26, ZONE_WORD[zone], { size: 11, fill: ZONE_INK, ls: 1, anchor: 'middle' })
  g += t(pad + 104 + chipW + 10, 26, `${tok(v.tokens)} tokens${v.window > 0 ? ` of ${tok(v.window)}` : ''}`, { size: 12, w: 600, fill: TEXT })

  // The bar: three bands, threshold ticks and the "you are here" marker.
  const by = 42
  const bh = 12
  const sx = xOf(v.limits.smartUntil)
  const dx = xOf(v.limits.dumbFrom)
  g += `<rect x="${barX}" y="${by}" width="${sx - barX}" height="${bh}" fill="${ZONE_HUE.smart}" fill-opacity=".35"/>`
  g += `<rect x="${sx}" y="${by}" width="${Math.max(0, dx - sx)}" height="${bh}" fill="${ZONE_HUE.edge}" fill-opacity=".45"/>`
  g += `<rect x="${dx}" y="${by}" width="${Math.max(0, barX + barW - dx)}" height="${bh}" fill="${ZONE_HUE.dumb}" fill-opacity=".35"/>`
  g += `<rect x="${barX}" y="${by}" width="${Math.max(0, xOf(v.tokens) - barX)}" height="${bh}" fill="${hue}"/>`
  const mx = xOf(v.tokens)
  g += `<path d="M${mx - 6} ${by - 8}h12l-6 7z" fill="${TEXT}"/>`
  g += t(barX, by + bh + 14, '0', { size: 10, w: 500 })
  // The two threshold labels lean apart (one ends at its line, the other starts at its), so they never collide.
  g += t(sx - 2, by + bh + 14, tok(v.limits.smartUntil), { size: 10, w: 600, fill: ZONE_HUE.smart, anchor: 'end' })
  g += t(dx + 2, by + bh + 14, tok(v.limits.dumbFrom), { size: 10, w: 600, fill: ZONE_HUE.dumb, anchor: 'start' })
  g += t(barX + barW, by + bh + 14, v.window > 0 ? tok(v.window) : '', { size: 10, w: 500, anchor: 'end' })

  // Advice and the curve: side by side when wide, stacked when narrow.
  const ay = by + bh + 40
  let advice = t(pad, ay, 'WHAT TO DO', { ls: 1.4 })
  advice += t(pad, ay + 20, ZONE_ADVICE[zone], { size: 13, w: 600, fill: TEXT })
  advice += t(pad, ay + 38, `SMART under ${tok(v.limits.smartUntil)} · EDGE to ${tok(v.limits.dumbFrom)} · DUMB above. A rule of thumb; the exact point is debated.`, { size: 10, w: 500 })

  const cw = wide ? Math.min(320, W - 480) : W - pad * 2
  const cx = wide ? W - pad - cw : pad
  const cy = wide ? by + bh + 26 : ay + 56
  const ch = 64
  const cMax = Math.max(span, 1)
  const px = (n: number) => cx + (cw * n) / cMax
  const py = (p: number) => cy + 14 + ch - (ch * p) / 100
  let d = ''
  for (let i = 0; i <= 60; i++) {
    const n = (cMax * i) / 60
    d += `${i ? 'L' : 'M'}${px(n).toFixed(1)} ${py(pullAt(n)).toFixed(1)}`
  }
  let curve = t(cx, cy, 'PULL OF YOUR FIRST INSTRUCTION', { ls: 1.2, size: 10 })
  curve += `<rect x="${cx}" y="${cy + 14}" width="${cw}" height="${ch}" fill="none" stroke="${LINE}"/>`
  curve += `<path d="${d}" fill="none" stroke="${MUTED}" stroke-width="2"/>`
  const here = pullAt(v.tokens)
  curve += `<circle cx="${px(Math.min(v.tokens, cMax))}" cy="${py(here)}" r="4" fill="${hue}"/>`
  curve += t(cx + cw, cy, `${Math.round(here)}% now`, { size: 10, w: 700, fill: hue, anchor: 'end' })
  curve += t(cx, cy + ch + 28, 'Illustration only, not a measurement: 100 / (1 + tokens / 50K)', { size: 10, w: 500 })

  g += advice + curve
  const h = cy + ch + 38 + 6
  const body = `<rect width="${W}" height="${h}" fill="${BG}"/><g transform="translate(0 6)">${g}</g>`
  const alt = `Context zone ${ZONE_WORD[zone]}: ${tok(v.tokens)} tokens. ${ZONE_ADVICE[zone]}`
  return { source: svgDoc(W, h, body, true), w: W, h, alt }
}
