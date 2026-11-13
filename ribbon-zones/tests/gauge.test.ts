import { expect, mock, test } from 'claude-code/testing'
import { dots, heat, resetLabel } from '../hooks/register'

const USAGE = {
  startedAt: 0,
  context: { window: 1000000, tokens: 245000, percent: 24 },
  rateLimits: [{ kind: 'five_hour', percentUsed: 58 }, { kind: 'seven_day', percentUsed: 47 }],
  cost: { usd: 3.4 },
}

const PROPS = {
  hasSurvey: false,
  isCollapsed: false,
  isWorking: false,
  maxRows: 4,
  bodyColumns: 100,
  scroll: { offset: 0, bodyRows: 4 },
  view: {},
} as const

test('the gauges fill five rounds by half steps and leave the rest hollow', async () => {
  expect(dots(0)).toEqual({ on: '', off: '○○○○○' })
  expect(dots(24)).toEqual({ on: '●', off: '○○○○' })
  expect(dots(47)).toEqual({ on: '●●◐', off: '○○' })
  expect(dots(100)).toEqual({ on: '●●●●●', off: '' })
  expect(dots(130)).toEqual({ on: '●●●●●', off: '' })
})

test('the gauge colour runs green, yellow, orange, then red from 95%', async () => {
  const rgb = (pct: number) => {
    const h = heat(pct)
    return { r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) }
  }
  const green = rgb(0)
  const yellow = rgb(47.5)
  const orange = rgb(71.25)
  const red = rgb(95)
  expect(green.g).toBeGreaterThan(green.r)
  expect(Math.abs(yellow.r - yellow.g)).toBeLessThan(8)
  expect(orange.r).toBeGreaterThan(orange.g)
  expect(orange.g).toBeGreaterThan(orange.b)
  expect(red.g).toBe(red.b)
  expect(heat(100)).toBe(heat(95))
})

test('the 7-day window shows as a 7D gauge after CTX', async ($, on) => {
  mock.store(on)
  mock.clock(on, { now: Date.parse('2098-12-31T22:00:00Z') })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: USAGE }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const band = await $.ui.mount({ plugin: 'ribbon-zones', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await band.find({ text: '●●◐' })).toBeDefined()
  expect(await band.find({ text: ' 47%' })).toBeDefined()
  const all = JSON.stringify(await band.find({ type: 'Box' }))
  expect(all.indexOf('CTX')).toBeLessThan(all.indexOf('7D'))
  expect(all.indexOf('7D')).toBeLessThan(all.indexOf('$3.40'))
  await band.unmount()
})

test('the 5-hour window shows as a 5H gauge between CTX and 7D', async ($, on) => {
  mock.store(on)
  mock.clock(on, { now: Date.parse('2098-12-31T22:00:00Z') })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: USAGE }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const band = await $.ui.mount({ plugin: 'ribbon-zones', surface, component: 'AbovePrompt', props: PROPS })
    expect(await band.find({ text: ' 58%' })).toBeDefined()
    expect(await band.find({ text: '●●◐' })).toBeDefined()
    const all = JSON.stringify(await band.find({ type: 'Box' }))
    expect(all.indexOf('CTX')).toBeLessThan(all.indexOf('5H'))
    expect(all.indexOf('5H')).toBeLessThan(all.indexOf('7D'))
    await band.unmount()
  }
})

test('a rate-limit measurement moves the 5H gauge, and none hides it', async ($, on) => {
  mock.store(on)
  mock.clock(on, { now: Date.parse('2098-12-31T22:00:00Z') })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { ...USAGE, rateLimits: [] } }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  let band = await $.ui.mount({ plugin: 'ribbon-zones', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(JSON.stringify(await band.find({ type: 'Box' })).includes('5H')).toBe(false)
  await band.unmount()

  await $.session.measure({
    context: USAGE.context,
    rateLimits: [{ kind: 'five_hour', percentUsed: 4 }],
    cost: USAGE.cost,
    changed: ['rateLimits'],
  })
  band = await $.ui.mount({ plugin: 'ribbon-zones', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await band.find({ text: ' 4%' })).toBeDefined()
  expect(JSON.stringify(await band.find({ type: 'Box' })).includes('7D')).toBe(false)
  await band.unmount()
})

test('the reset time reads as 24-hour local time', async () => {
  expect(resetLabel(new Date(2098, 11, 31, 13, 0).toISOString())).toBe('Reset 13:00')
  expect(resetLabel(new Date(2098, 11, 31, 1, 5).toISOString())).toBe('Reset 01:05')
  expect(resetLabel(undefined)).toBe(null)
  expect(resetLabel('not a time')).toBe(null)
})

test('with the day, the reset time leads with the short weekday', async () => {
  // 2098-12-29 is a Monday.
  expect(resetLabel(new Date(2098, 11, 29, 9, 0).toISOString(), true)).toBe('Reset Mon 09:00')
  expect(resetLabel(new Date(2098, 11, 31, 13, 0).toISOString(), true)).toBe('Reset Wed 13:00')
  expect(resetLabel(undefined, true)).toBe(null)
})

test('the 7D gauge shows the day and time the 7-day window resets', async ($, on) => {
  mock.store(on)
  mock.clock(on, { now: Date.parse('2098-12-31T22:00:00Z') })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  const hourAt = new Date(2098, 11, 31, 13, 0).toISOString()
  const weekAt = new Date(2098, 11, 29, 9, 0).toISOString()
  on('session.usage', () => ({ value: { ...USAGE, rateLimits: [
    { kind: 'five_hour', percentUsed: 4, resetsAt: hourAt },
    { kind: 'seven_day', percentUsed: 47, resetsAt: weekAt },
  ] } }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  for (const surface of ['terminal', 'desktop'] as const) {
    for (const bodyColumns of [200, 40]) {
      const band = await $.ui.mount({ plugin: 'ribbon-zones', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns } })
      const all = JSON.stringify(await band.find({ type: 'Box' }))
      expect(all.indexOf('Reset 13:00')).toBeLessThan(all.indexOf('7D'))
      expect(all.indexOf('7D')).toBeLessThan(all.indexOf('Reset Mon 09:00'))
      await band.unmount()
    }
  }
})

test('the 5H gauge shows when the 5-hour window resets', async ($, on) => {
  mock.store(on)
  mock.clock(on, { now: Date.parse('2098-12-31T22:00:00Z') })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  const resetsAt = new Date(2098, 11, 31, 13, 0).toISOString()
  on('session.usage', () => ({ value: { ...USAGE, rateLimits: [{ kind: 'five_hour', percentUsed: 4, resetsAt }] } }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  for (const surface of ['terminal', 'desktop'] as const) {
    for (const bodyColumns of [160, 40]) {
      const band = await $.ui.mount({ plugin: 'ribbon-zones', surface, component: 'AbovePrompt', props: { ...PROPS, bodyColumns } })
      const all = JSON.stringify(await band.find({ type: 'Box' }))
      expect(all.includes('Reset 13:00')).toBe(true)
      expect(all.indexOf('5H')).toBeLessThan(all.indexOf('Reset 13:00'))
      await band.unmount()
    }
  }
})

test('a rate-limit measurement moves the 7D gauge, and none hides it', async ($, on) => {
  mock.store(on)
  mock.clock(on, { now: Date.parse('2098-12-31T22:00:00Z') })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { ...USAGE, rateLimits: [] } }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  let band = await $.ui.mount({ plugin: 'ribbon-zones', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(JSON.stringify(await band.find({ type: 'Box' })).includes('7D')).toBe(false)
  await band.unmount()

  await $.session.measure({
    context: USAGE.context,
    rateLimits: [{ kind: 'seven_day', percentUsed: 91.5 }],
    cost: USAGE.cost,
    changed: ['rateLimits'],
  })
  band = await $.ui.mount({ plugin: 'ribbon-zones', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  expect(await band.find({ text: ' 92%' })).toBeDefined()
  expect(await band.find({ text: '●●●●◐' })).toBeDefined()
  await band.unmount()
})
