import { expect, mock, test } from 'claude-code/testing'
import { limitsOf, pullAt, zoneOf } from '../hooks/zones.js'

const PROPS = {
  hasSurvey: false,
  isWorking: false,
  maxRows: 4,
  bodyColumns: 100,
  scroll: { offset: 0, bodyRows: 4 },
  view: {},
} as const

const L = limitsOf(undefined)

test('zones come from absolute tokens at 125K and 150K', async () => {
  expect(zoneOf(0, L)).toBe('smart')
  expect(zoneOf(124_999, L)).toBe('smart')
  expect(zoneOf(125_000, L)).toBe('edge')
  expect(zoneOf(150_000, L)).toBe('edge')
  expect(zoneOf(150_001, L)).toBe('dumb')
  expect(zoneOf(241_000, L)).toBe('dumb')
})

test('thresholds come from config, and bad values fall back', async () => {
  expect(limitsOf({ smartUntil: 80_000, dumbFrom: 100_000 })).toEqual({ smartUntil: 80_000, dumbFrom: 100_000 })
  expect(limitsOf({ smartUntil: 'x', dumbFrom: -1 })).toEqual({ smartUntil: 125_000, dumbFrom: 150_000 })
  expect(limitsOf({ smartUntil: 200_000 })).toEqual({ smartUntil: 200_000, dumbFrom: 200_000 })
})

test('the pull curve is 100 at zero and 50 at 50K', async () => {
  expect(pullAt(0)).toBe(100)
  expect(pullAt(50_000)).toBe(50)
})

const band = async ($: any, on: any, tokens: number, window: number) => {
  mock.store(on)
  mock.clock(on, { now: Date.parse('2098-12-31T22:00:00Z') })
  on('session.start', ($: any, e: any) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window, tokens, percent: (tokens / window) * 100 }, rateLimits: [{ kind: 'seven_day', percentUsed: 6 }], cost: { usd: 2.18 } },
  }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  return $.ui.mount({ plugin: 'ribbon-zones', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
}

for (const [tokens, word] of [[100_000, ' SMART '], [130_000, ' EDGE '], [241_000, ' DUMB ']] as const) {
  test(`the pill reads${word}at ${tokens} tokens of a 1M window`, async ($, on) => {
    const b = await band($, on, tokens, 1_000_000)
    expect(await b.find({ text: word })).toBeDefined()
    await b.unmount()
  })
}

test('241K in a 1M window is DUMB even though the gauge says 24%', async ($, on) => {
  const b = await band($, on, 241_000, 1_000_000)
  expect(await b.find({ text: ' 24%' })).toBeDefined()
  expect(await b.find({ text: ' · 241k/1M' })).toBeDefined()
  expect(await b.find({ text: ' DUMB ' })).toBeDefined()
  expect(await b.find({ text: '$2.18' })).toBeDefined()
  expect(await b.find({ key: 'ctx-clear' })).toBeDefined()
  expect(await b.find({ key: 'ctx-compact' })).toBeDefined()
  await b.unmount()
})

test('Show opens the zone panel before the first reply, Hide closes it', async ($, on) => {
  const b = await band($, on, 241_000, 1_000_000)
  expect(await b.find({ key: 'zone-card' })).toBeUndefined()
  await b.press({ key: 'cache-fold' })
  const card = await b.find({ key: 'zone-card' })
  expect(card).toBeDefined()
  const s = JSON.stringify(card)
  expect(s).toContain('Context zone DUMB')
  expect(s).toContain('Illustration only, not a measurement')
  expect(s).toContain('/clear')
  await b.press({ key: 'cache-fold' })
  expect(await b.find({ key: 'zone-card' })).toBeUndefined()
  await b.unmount()
})
