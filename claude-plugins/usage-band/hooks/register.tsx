import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionUsage } from 'claude-code'

import type { Cache, Details, Usage, Window } from '../types'

const usageAtom = atom({ plugin: 'usage-band', key: 'usage' } as const, null)
const cacheAtom = atom({ plugin: 'usage-band', key: 'cache' } as const, null)
const nowAtom = atom({ plugin: 'usage-band', key: 'now' } as const, 0)
const compactAtom = atom({ plugin: 'usage-band', key: 'isCompactQueued' } as const, false)
const detailsAtom = atom({ plugin: 'usage-band', key: 'openDetails' } as const, null)
const modelAtom = atom({ plugin: 'usage-band', key: 'model' } as const, null)

// The links the band draws on desktop point here; the band answers the click,
// and the .invalid host means a click it misses opens nothing real.
const LINK_HOST = 'https://usage-band.invalid/'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const FIVE_HOURS = 5 * HOUR
const SEVEN_DAYS = 7 * 24 * HOUR
const BLOCKS = 8

// Red is bad, yellow is a warning, green is fine.
const GREEN = '#4C9A2A'
const YELLOW = '#D9A400'
const RED = '#E5484D'
// The unfilled part of every bar.
const TRACK = '#3A3A3A'

type Health = 'good' | 'warn' | 'bad'
const COLOR: Record<Health, string> = { good: GREEN, warn: YELLOW, bad: RED }

// List prices in US dollars per million input tokens (Anthropic API, Nov 2026).
// A cache write costs 1.25x input for a 5-minute cache, 2x for a 1-hour one.
type Price = { match: string; name: string; input: (tokens: number) => number; read: number }
const PRICES: Price[] = [
  { match: 'fable', name: 'Fable', input: () => 8, read: 0.2 },
  { match: 'opus', name: 'Opus', input: () => 4, read: 0.2 },
  { match: 'sonnet', name: 'Sonnet', input: () => 2, read: 0.1 },
  // Haiku 5.5 costs more past 100K tokens of prompt.
  { match: 'haiku', name: 'Haiku', input: t => (t > 100_000 ? 0.5 : 0.1), read: 0.01 },
]

function toUsage(m: Pick<SessionUsage, 'rateLimits' | 'context'>): Usage {
  const pick = (kind: string): Window | null => {
    const w = m.rateLimits.find(r => r.kind === kind)
    return w ? { percentUsed: w.percentUsed, resetsAt: w.resetsAt } : null
  }
  return {
    sevenDay: pick('seven_day'),
    fiveHour: pick('five_hour'),
    contextPercent: m.context.percent ?? null,
    contextTokens: m.context.tokens ?? null,
    contextWindow: m.context.window,
  }
}

function duration(ms: number): string {
  if (ms <= 0) return 'now'
  const mins = Math.floor(ms / MINUTE)
  const days = Math.floor(mins / 1440)
  const hours = Math.floor((mins % 1440) / 60)
  const rest = mins % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${rest}m`
  return `${rest}m`
}

function tokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M`
  return `${Math.round(n / 1000)}k`
}

function usd(n: number): string {
  return n < 0.01 ? '<$0.01' : `$${n.toFixed(2)}`
}

// How far into a window we are, 0 to 1; null without a reset time.
function elapsed(w: Window, windowMs: number, now: number): number | null {
  if (!w.resetsAt) return null
  return Math.min(1, Math.max(0, 1 - (Date.parse(w.resetsAt) - now) / windowMs))
}

// A limit is unhealthy when it is nearly used up, or when it is being used
// much faster than its window is passing (on pace to run out before reset).
function limitHealth(w: Window, windowMs: number, now: number): Health {
  const used = w.percentUsed
  if (used >= 90) return 'bad'
  if (used >= 70) return 'warn'
  const into = elapsed(w, windowMs, now)
  if (into !== null) {
    const pace = into > 0.05 ? used / (into * 100) : 0
    if (pace >= 1.5 && used >= 25) return 'bad'
    if (pace >= 1.15 && used >= 15) return 'warn'
  }
  return 'good'
}

// By tokens, not percent: quality drops with size whatever the window is.
function contextHealth(tokenCount: number): Health {
  if (tokenCount > 160_000) return 'bad'
  if (tokenCount >= 120_000) return 'warn'
  return 'good'
}

function cacheHealth(leftMs: number): Health {
  if (leftMs <= 0) return 'bad'
  if (leftMs <= 10 * MINUTE) return 'warn'
  return 'good'
}

function contextTokens(u: Usage): number | null {
  if (u.contextTokens !== null) return u.contextTokens
  if (u.contextPercent !== null) return (u.contextPercent / 100) * u.contextWindow
  return null
}

async function refreshUsage($: EngineInterface) {
  const u = await $.session.usage()
  await update($, usageAtom, () => toUsage(u))
}

async function refreshModel($: EngineInterface) {
  const model = await $.session.model()
  await update($, modelAtom, () => model)
}

export const register: Register = on => {
  let stopTick: (() => void) | undefined

  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await refreshUsage($)
    await refreshModel($)
    const t = await $.clock.now()
    await update($, nowAtom, () => t)
    stopTick?.()
    // Keep the countdowns moving.
    const timer = $.clock.every(30_000, () => {
      void $.clock.now().then(now => update($, nowAtom, () => now))
    })
    stopTick = () => timer.cancel()
    return result
  })

  // Any compaction (this band's, a typed /compact, or auto) shrinks the
  // context; read it again so the bar doesn't show the old size.
  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    if (!e.agentId && e.trigger !== 'precompute') {
      await update($, compactAtom, () => false)
      if (!result.skip) await refreshUsage($)
    }
    return result
  }).catch(($, e, next) => next(e))

  on('session.measure', async ($, e, next) => {
    await update($, usageAtom, () => toUsage(e))
    return next(e)
  })

  // Each main-thread request writes or renews the prompt cache.
  on('turn.step', async function* ($, e, next) {
    const at = await $.clock.now()
    const result = yield* next(e)
    const u = result.usage
    if (u) {
      const only5m =
        (u.ephemeral_5m_input_tokens ?? 0) > 0 && (u.ephemeral_1h_input_tokens ?? 0) === 0
      const cache: Cache = { at, ttlMs: only5m ? 5 * MINUTE : HOUR }
      await update($, cacheAtom, () => cache)
      await refreshModel($)
      const t = await $.clock.now()
      await update($, nowAtom, () => t)
    }
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const usage = await read($, usageAtom)
    const cache = await read($, cacheAtom)
    const now = (await read($, nowAtom)) || (await $.clock.now())
    const isCompactQueued = await read($, compactAtom)
    const openDetails = await read($, detailsAtom)
    const model = await read($, modelAtom)

    const { Box, Text, Button, Markdown } = $.ui.resolve(e)

    // The press only queues: /compact waits for the session to be idle and
    // can take minutes, far past a press's budget, so it runs on its own.
    const queueCompact = async () => {
      await update($, compactAtom, () => true)
      void $.command
        .run({ command: 'compact' })
        .then(() => refreshUsage($))
        .catch(err =>
          $.ui.toast(`Couldn't run /compact: ${err instanceof Error ? err.message : String(err)}`),
        )
        .finally(() => update($, compactAtom, () => false))
    }

    // One item shows its details at a time; clicking it again closes them.
    const toggle = (which: Details) => async () => {
      await update($, detailsAtom, open => (open === which ? null : which))
    }

    // Marks the item whose details are open; blank otherwise, so rows line up.
    const dot = (key: string, isOn: boolean) => (
      <Box key={`${key}-dot`} width={1} flexShrink={0}>
        {isOn ? (
          <Box key={`${key}-on`}>
            <Text mono bold>
              ●
            </Text>
          </Box>
        ) : null}
      </Box>
    )

    // A row's name drawn as a link: the click is the row's action. Desktop
    // draws a Button as a native button, so there it is a markdown link; the
    // terminal draws a plain Button as its label, underlined under the pointer.
    // Each sits in its own keyed Box, so only the one under the pointer lights.
    const link = (key: string, text: string, width: number, onPress: () => Promise<void>) => {
      const href = `${LINK_HOST}${key}`
      return (
        <Box key={`${key}-link`} width={width} flexShrink={0}>
          {e.surface === 'desktop' ? (
            <Markdown
              key={key}
              text={`[${text}](${href})`}
              pressableLinks={[href]}
              onLinkPress={() => onPress()}
            />
          ) : (
            <Button
              key={key}
              label={text}
              plain
              dimColor
              hover={{ underline: true }}
              onPress={() => onPress()}
            />
          )}
        </Box>
      )
    }

    const blank = (width: number) => <Box width={width} flexShrink={0} />

    const label = (text: string, width = 8) => (
      <Box width={width} flexShrink={0}>
        <Text mono dimColor>
          {text}
        </Text>
      </Box>
    )

    const bar = (percent: number, health: Health) => {
      const raw = Math.round((percent / 100) * BLOCKS)
      const filled = Math.min(BLOCKS, Math.max(percent > 0 ? 1 : 0, raw))
      return (
        <Box flexShrink={0}>
          <Text mono color={COLOR[health]} wrap="truncate-end">
            {'█'.repeat(filled)}
            <Text mono color={TRACK}>
              {'█'.repeat(BLOCKS - filled)}
            </Text>
          </Text>
        </Box>
      )
    }

    const value = (text: string, color: string, width: number) => (
      <Box width={width} flexShrink={0} justifyContent="flex-end">
        <Text mono bold color={color} wrap="truncate-end">
          {text}
        </Text>
      </Box>
    )

    const note = (text: string, width?: number) => (
      <Box width={width} flexShrink={0}>
        <Text mono dimColor wrap="truncate-end">
          {text}
        </Text>
      </Box>
    )

    const row = (key: string, ...children: unknown[]) => (
      <Box key={key} flexDirection="row" alignItems="center" gap={1}>
        {children as never}
      </Box>
    )

    const limitRow = (
      name: string,
      w: Window | null,
      windowMs: number,
      head: unknown[],
    ) => {
      if (!w) return row(name, ...head, label(name, 2), note('no reading yet', 23))
      const health = limitHealth(w, windowMs, now)
      const used = Math.round(w.percentUsed)
      const reset = w.resetsAt ? duration(Date.parse(w.resetsAt) - now) : ''
      return row(
        name,
        ...head,
        label(name, 2),
        bar(used, health),
        value(`${used}%`, COLOR[health], 4),
        note(reset, 7),
      )
    }

    const ctxTokens = usage ? contextTokens(usage) : null

    const ctxRow = () => {
      const name = link('compact', 'context', 8, isCompactQueued ? async () => {} : queueCompact)
      const queued = isCompactQueued ? (
        <Text key="queued" mono dimColor>
          ⏳
        </Text>
      ) : null
      const mark = dot('ctx', false)
      if (!usage || ctxTokens === null) return row('ctx', mark, name, note('no reading yet', 23), queued)
      const percent = Math.round((ctxTokens / usage.contextWindow) * 100)
      const health = contextHealth(ctxTokens)
      return row(
        'ctx',
        mark,
        name,
        bar(percent, health),
        value(`${percent}%`, COLOR[health], 4),
        note(`${tokens(ctxTokens)}/${tokens(usage.contextWindow)}`, 9),
        queued,
      )
    }

    const leftMs = cache ? cache.at + cache.ttlMs - now : 0
    const isWarm = leftMs > 0

    const cacheRow = () => {
      const health = cacheHealth(leftMs)
      const ttlPercent = cache && isWarm ? (leftMs / cache.ttlMs) * 100 : 0
      const detail = isWarm ? `${duration(leftMs)} left` : cache ? 'expired' : 'no reply'
      return row(
        'cache',
        dot('cache', openDetails === 'cache'),
        link('cache-more', 'cache', 8, toggle('cache')),
        bar(ttlPercent, health),
        value(isWarm ? 'warm' : 'cold', COLOR[health], 4),
        note(detail, 9),
      )
    }

    // What the next message costs to send on each model: on the current model
    // a warm cache is read; anything else writes the whole context again.
    const cacheDetails = () => {
      const count = ctxTokens ?? 0
      const ttl = cache?.ttlMs ?? HOUR
      const writeRate = ttl <= 5 * MINUTE ? 1.25 : 2
      const idle = cache ? duration(now - cache.at) : null
      const windowPart = usage ? ` · ${Math.round((count / usage.contextWindow) * 100)}% of the ${tokens(usage.contextWindow)} context` : ''
      const current = model?.toLowerCase() ?? ''
      const costs = PRICES.map(p => {
        const isYou = current.includes(p.match)
        const perMillion = isYou && isWarm ? p.read : p.input(count) * writeRate
        return { ...p, isYou, cost: (count / 1_000_000) * perMillion }
      })
      return (
        <Box key="cache-details" flexDirection="column" paddingX={1}>
          <Text mono>
            <Text bold color={COLOR[cacheHealth(leftMs)]}>
              {isWarm ? 'WARM' : 'COLD'}
            </Text>
            <Text dimColor>
              {idle ? ` · idle ${idle}` : ' · no reply yet'} · {ttl <= 5 * MINUTE ? '5-minute' : '1-hour'} cache
            </Text>
          </Text>
          <Text mono>
            <Text bold>{tokens(count)}</Text>
            <Text dimColor> tokens to re-cache{windowPart}</Text>
          </Text>
          <Box key="costs" flexDirection="row" gap={3} marginTop={1}>
            <Text mono dimColor>
              next message
            </Text>
            {costs.map(c => (
              <Text key={c.match} mono bold={c.isYou} dimColor={!c.isYou}>
                {c.name} {usd(c.cost)}
                {c.isYou ? ' (you)' : ''}
              </Text>
            ))}
          </Box>
        </Box>
      )
    }

    // Each limit's pace and when it resets, side by side.
    const usageDetails = () => {
      const section = (title: string, w: Window | null, windowMs: number) => {
        if (!w) {
          return (
            <Box key={title} flexDirection="column">
              <Text bold>{title}</Text>
              <Text dimColor>No reading yet. It shows after the next reply.</Text>
            </Box>
          )
        }
        const health = limitHealth(w, windowMs, now)
        const used = Math.round(w.percentUsed)
        const into = elapsed(w, windowMs, now)
        const projected = into && into > 0.05 ? Math.round(w.percentUsed / into) : null
        const resetAt = w.resetsAt
          ? new Date(w.resetsAt).toLocaleString(undefined, {
              weekday: 'short',
              hour: 'numeric',
              minute: '2-digit',
            })
          : null
        return (
          <Box key={title} flexDirection="column">
            <Text bold>{title}</Text>
            <Text>
              <Text bold color={COLOR[health]}>
                {used}% used
              </Text>
              <Text dimColor> · {100 - used}% left</Text>
            </Text>
            {into !== null && <Text dimColor>{Math.round(into * 100)}% of the window has passed</Text>}
            {projected !== null && (
              <Text dimColor>
                At this pace: about {projected}% by the reset
                {projected > 100 ? ', so it runs out first' : ''}
              </Text>
            )}
            {resetAt && w.resetsAt && (
              <Text dimColor>
                Resets {resetAt} (in {duration(Date.parse(w.resetsAt) - now)})
              </Text>
            )}
          </Box>
        )
      }
      return (
        <Box key="usage-details" flexDirection="row" columnGap={6} paddingX={1}>
          {section('5-hour limit', usage?.fiveHour ?? null, FIVE_HOURS)}
          {section('7-day limit', usage?.sevenDay ?? null, SEVEN_DAYS)}
        </Box>
      )
    }

    // A thin rule between the band and the open details.
    const separator = (
      <Box key="separator" marginY={1}>
        <Text mono dimColor wrap="truncate-end">
          {'─'.repeat(Math.max(20, e.props.bodyColumns - 2))}
        </Text>
      </Box>
    )

    return (
      <Box flexDirection="column" paddingX={1}>
        <Box key="columns" flexDirection="row" columnGap={4}>
          <Box key="limits" flexDirection="column" flexShrink={0}>
            {limitRow('5h', usage?.fiveHour ?? null, FIVE_HOURS, [
              dot('usage', openDetails === 'usage'),
              link('usage-details', 'usage', 5, toggle('usage')),
            ])}
            {limitRow('7d', usage?.sevenDay ?? null, SEVEN_DAYS, [dot('7d', false), blank(5)])}
          </Box>
          <Box key="session" flexDirection="column" flexShrink={0}>
            {ctxRow()}
            {cacheRow()}
          </Box>
        </Box>
        {openDetails && separator}
        {openDetails === 'usage' && usageDetails()}
        {openDetails === 'cache' && cacheDetails()}
      </Box>
    )
  })
}
