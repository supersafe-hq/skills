import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'usage-band',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 4 },
    view: {},
  },
} as const

const NOW = Date.parse('2026-11-24T12:00:00Z')
const link = (key: string) => ({ href: `https://usage-band.invalid/${key}` })
// Desktop draws the row names as markdown links, the terminal as plain Buttons.
const LINK = { desktop: 'Markdown', terminal: 'Button' } as const

test('two columns: limits used, then context and cache', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200_000 }, rateLimits: [] },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: NOW }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.session.measure({
    context: { window: 1_000_000, tokens: 165_000, percent: 16.5 },
    rateLimits: [
      // 1h into a 5h window with 14% used: on pace, green.
      { kind: 'five_hour', percentUsed: 14, resetsAt: new Date(NOW + 4 * 3_600_000).toISOString() },
      // 92% used: red.
      { kind: 'seven_day', percentUsed: 92, resetsAt: new Date(NOW + 2 * 86_400_000).toISOString() },
    ],
    changed: ['context', 'rateLimits'],
  })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect((await ui.find({ type: 'Text', text: /^14%$/ }))?.props.color).toBe('#4C9A2A')
    expect((await ui.find({ type: 'Text', text: /^92%$/ }))?.props.color).toBe('#E5484D')
    expect(await ui.find({ type: 'Text', text: /^4h 0m$/ })).toBeTruthy()
    for (const key of ['usage-details', 'compact', 'cache-more']) {
      expect(await ui.find({ type: LINK[surface], key })).toBeTruthy()
    }
    expect(await ui.find({ type: 'Button', key: 'Details' })).toBeFalsy()
    expect(await ui.find({ type: 'Text', text: /^165k\/1M$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^cold$/ })).toBeTruthy()
    // 165k tokens of a 1M window: 17% looks small, but past 160k it is red.
    expect((await ui.find({ type: 'Text', text: /^17%$/ }))?.props.color).toBe('#E5484D')
    if (surface === 'terminal') {
      expect((await ui.find({ type: 'Button', key: 'compact' }))?.props.label).toBe('context')
      expect((await ui.find({ type: 'Button', key: 'usage-details' }))?.props.label).toBe('usage')
    } else {
      expect((await ui.find({ type: 'Markdown', key: 'cache-more' }))?.props.text).toBe(
        `[cache](${link('cache-more').href})`,
      )
    }

    await ui.unmount()
  }
})

test('clicking context queues /compact', async ($, on) => {
  const ran: string[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200_000, tokens: 50_000, percent: 25 }, rateLimits: [] },
  }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: NOW }))
  on('command.run', (_, e) => {
    ran.push(e.command)
    return { text: '' }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  await ui.press({ key: 'compact', link: link('compact') })
  expect(ran).toEqual(['compact'])

  await ui.unmount()
})

test('usage and cache open their details below, one at a time, with a dot and a rule', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 1_000_000, tokens: 500_000, percent: 50 }, rateLimits: [] },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: NOW }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.session.measure({
    context: { window: 1_000_000, tokens: 500_000, percent: 50 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 14, resetsAt: new Date(NOW + 4 * 3_600_000).toISOString() },
      { kind: 'seven_day', percentUsed: 92, resetsAt: new Date(NOW + 2 * 86_400_000).toISOString() },
    ],
    changed: ['context', 'rateLimits'],
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  // Cold, 1-hour cache: 500k tokens written at 2x Opus input ($4) is $4.00.
  const costs = { type: 'Text', text: /Opus \$4\.00 \(you\)/ } as const
  const limits = { type: 'Text', text: /^7-day limit$/ } as const
  const dot = { type: 'Text', text: /^●$/ } as const
  const rule = { type: 'Text', text: /^─+$/ } as const
  const isLit = async (key: string) => !!(await ui.find({ type: 'Box', key: `${key}-on` }))

  expect(await ui.find(costs)).toBeFalsy()
  expect(await ui.find(limits)).toBeFalsy()
  expect(await ui.find(dot)).toBeFalsy()
  expect(await ui.find(rule)).toBeFalsy()

  await ui.press({ key: 'usage-details', link: link('usage-details') })
  expect(await ui.find(limits)).toBeTruthy()
  expect(await ui.find(costs)).toBeFalsy()
  expect(await ui.find(rule)).toBeTruthy()
  expect(await isLit('usage')).toBe(true)
  expect(await isLit('cache')).toBe(false)

  // Opening cache swaps the details and moves the dot.
  await ui.press({ key: 'cache-more', link: link('cache-more') })
  expect(await ui.find(costs)).toBeTruthy()
  expect(await ui.find(limits)).toBeFalsy()
  expect(await isLit('usage')).toBe(false)
  expect(await isLit('cache')).toBe(true)

  await ui.press({ key: 'cache-more', link: link('cache-more') })
  expect(await ui.find(costs)).toBeFalsy()
  expect(await ui.find(dot)).toBeFalsy()
  expect(await ui.find(rule)).toBeFalsy()

  await ui.unmount()
})
