import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Limit } from '../types'

const limits = atom({ plugin: 'usage-band', key: 'limits' } as const, [] as Limit[])

const LABEL: Record<string, string> = { five_hour: '5-hour', seven_day: 'Weekly' }
const USAGE_URL = 'https://api.anthropic.com/api/oauth/usage'
const STORE_KEY = 'limits'
const POLL_MS = 60_000

// Set once the server refuses this sign-in; polling stops for the session.
let isRefused = false

// The reset time as the app's usage page shows it: "20:40" today, "Fri 06:00"
// on another day. In `timeZone` when given (IANA name), else local time.
function resetAt(iso: string | undefined, timeZone: string | undefined, now = new Date()): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime()) || at.getTime() <= now.getTime()) return ''
  const parts = (d: Date) => {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    })
    const p = Object.fromEntries(fmt.formatToParts(d).map(x => [x.type, x.value]))
    return { day: `${p.year}-${p.month}-${p.day}`, weekday: p.weekday ?? '', time: `${p.hour}:${p.minute}` }
  }
  let a, n
  try {
    a = parts(at)
    n = parts(now)
  } catch {
    // An unknown time zone name: fall back to local time.
    if (timeZone) return resetAt(iso, undefined, now)
    return ''
  }
  return ` · resets ${a.day === n.day ? '' : `${a.weekday} `}${a.time}`
}

// A window whose reset time has passed has started over.
function fresh(list: readonly Limit[], now = Date.now()): Limit[] {
  return list.map(l =>
    l.resetsAt && Date.parse(l.resetsAt) <= now ? { kind: l.kind, percentUsed: 0 } : { ...l },
  )
}

async function store($: EngineInterface, list: readonly Limit[]) {
  const shown = list.filter(l => LABEL[l.kind])
  if (shown.length === 0) return
  const clean = shown.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt }))
  await update($, limits, () => clean)
  await $.store.set(STORE_KEY, clean)
}

// Reads the account's live usage, as the app's usage page does. Null when it can't.
async function fetchLive($: EngineInterface): Promise<Limit[] | null> {
  const auth = await $.session.authorize()
  if (!auth || auth.kind !== 'bearer') return null
  const res = await $.http.fetch(USAGE_URL, {
    auth: auth.handle,
    headers: { 'anthropic-beta': 'oauth-2025-04-20' },
    timeoutMs: 10_000,
  })
  if (res.status === 401 || res.status === 403) isRefused = true
  if (!res.ok) {
    $.ui.log(`usage-band: usage request answered ${res.status}`, { to: 'debug' })
    return null
  }
  const body = JSON.parse(res.text) as Record<string, { utilization?: number | null; resets_at?: string | null } | null>
  const out: Limit[] = []
  for (const kind of Object.keys(LABEL)) {
    const w = body[kind]
    if (w && typeof w.utilization === 'number') {
      out.push({ kind, percentUsed: w.utilization, resetsAt: w.resets_at ?? undefined })
    }
  }
  return out
}

async function refresh($: EngineInterface) {
  if (isRefused) return
  try {
    const live = await fetchLive($)
    if (live) await store($, live)
  } catch (err) {
    $.ui.log(`usage-band: ${String(err)}`, { to: 'debug' })
  }
}

export const register: Register = (on, options) => {
  const tz = typeof options.timezone === 'string' && options.timezone.trim() !== '' ? options.timezone.trim() : undefined

  on('session.start', async ($, e, next) => {
    const r = await next(e)
    $.ui.status(undefined)

    // Show the last known figures at once, before any reply.
    const saved = (await $.store.get(STORE_KEY)) as Limit[] | undefined
    if (Array.isArray(saved) && saved.length > 0) {
      await update($, limits, () => fresh(saved))
    }

    try {
      await store($, (await $.session.usage()).rateLimits)
    } catch {}

    await refresh($)
    if (!isRefused) {
      const timer = $.clock.every(POLL_MS, () => {
        if (isRefused) timer.cancel()
        else void refresh($)
      })
    }
    return r
  })

  on('session.measure', async ($, e, next) => {
    await store($, e.rateLimits)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = fresh(await read($, limits)).filter(l => LABEL[l.kind])
    if (e.props.hasSurvey || list.length === 0) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row">
        {list.map(l => {
          const p = Math.round(l.percentUsed)
          const color = p >= 90 ? 'red' : p >= 70 ? 'yellow' : 'green'
          return (
            <Box key={l.kind} marginRight={3}>
              <Text dimColor>{LABEL[l.kind]}: </Text>
              <Text color={color} bold>{p}%</Text>
              <Text dimColor>{resetAt(l.resetsAt, tz)}</Text>
            </Box>
          )
        })}
      </Box>
    )
  })
}
