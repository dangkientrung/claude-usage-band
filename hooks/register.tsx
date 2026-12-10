import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Limit } from '../types'

const limits = atom({ plugin: 'usage-band', key: 'limits' } as const, [] as Limit[])

const LABEL: Record<string, string> = { five_hour: '5 giờ', seven_day: 'Tuần' }

function resetIn(iso?: string, now = Date.now()): string {
  if (!iso) return ''
  const ms = Date.parse(iso) - now
  if (!(ms > 0)) return ''
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  return h >= 24 ? ` · reset ${Math.floor(h / 24)}d${h % 24}h` : ` · reset ${h}h${m}m`
}

async function store($: EngineInterface, list: readonly Limit[]) {
  if (list.length === 0) return
  await update($, limits, () => list.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt })))
  $.ui.status(undefined)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    try {
      await store($, (await $.session.usage()).rateLimits)
    } catch {}
    return r
  })

  on('session.measure', async ($, e, next) => {
    await store($, e.rateLimits)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = (await read($, limits)).filter(l => LABEL[l.kind])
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
              <Text dimColor>{resetIn(l.resetsAt)}</Text>
            </Box>
          )
        })}
      </Box>
    )
  })
}
