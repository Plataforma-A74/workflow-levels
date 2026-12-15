import { assert, test } from 'orca/testing'
import { buildReport } from './report'
import type { DispatchEntry, LevelRecord } from './store'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 15, 12, 0, 0)

function dispatch(overrides: Partial<DispatchEntry> & Pick<DispatchEntry, 'terminalId'>): DispatchEntry {
  return {
    at: NOW - DAY,
    inputKind: 'driving',
    declared: null,
    decision: 'injected',
    ...overrides
  }
}

test('relatório separa janelas de 14 e 30 dias, sem workspace e sem evento', () => {
  const dispatches: DispatchEntry[] = [
    dispatch({ at: NOW - DAY, terminalId: 't1', workspaceId: 'w1', declared: 2, decision: 'pass' }),
    dispatch({ at: NOW - 2 * DAY, terminalId: 't2', inputKind: 'driving' }),
    dispatch({ at: NOW - 20 * DAY, terminalId: 't3', workspaceId: 'w2', decision: 'denied' }),
    dispatch({ at: NOW - 40 * DAY, terminalId: 't4' })
  ]
  const levels: Record<string, LevelRecord> = {
    t1: { level: 2, origin: 'operator', at: NOW }
  }

  const report = buildReport({
    now: NOW,
    mode: 'advisory',
    dispatches,
    levels,
    sessions: [
      { terminalId: 't1', workspaceId: 'w1' },
      { terminalId: 't5', workspaceId: 'w1' }
    ],
    defaultLevel: 1
  })

  assert.match(report, /Adesão — 14 e 30 dias \(modo consultivo\)/)
  assert.match(report, /Sessões observadas: 3 \| Dispatches: 3 \(30d\) · 2 \(14d\)/)
  assert.match(report, /Sem declaração: 2 \(66,7%\) em 30d · 1 \(50,0%\) em 14d/)
  assert.match(report, /1 injetados, 1 negados, 0 falhas/)
  assert.match(report, /Nível atual: N2 ×1, não declarado ×1/)
  assert.match(report, /Sem workspace: 1 dispatches/)
  assert.match(report, /Sem evento observado: 1 sessões/)
  assert.match(report, /Nível padrão \(sugestão, não conta como declaração\): N1/)
})

test('relatório sem dispatches mostra zeros e nenhum registro', () => {
  const report = buildReport({
    now: NOW,
    mode: 'off',
    dispatches: [],
    levels: {},
    sessions: [],
    defaultLevel: 3
  })
  assert.match(report, /modo desligado/)
  assert.match(report, /Sessões observadas: 0 \| Dispatches: 0 \(30d\) · 0 \(14d\)/)
  assert.match(report, /Sem declaração: 0 \(—\) em 30d · 0 \(—\) em 14d/)
  assert.match(report, /Nível atual: nenhum registrado/)
})

test('relatório conta falhas do worker sem somá-las à adesão', () => {
  const report = buildReport({
    now: NOW,
    mode: 'blocking',
    dispatches: [
      dispatch({ terminalId: 't1', workspaceId: 'w1', decision: 'failed' }),
      dispatch({ terminalId: 't1', workspaceId: 'w1', declared: 2, decision: 'pass' })
    ],
    levels: { t1: { level: 2, origin: 'agent', at: NOW } },
    sessions: [{ terminalId: 't1', workspaceId: 'w1' }],
    defaultLevel: 1
  })
  assert.match(report, /1 falhas/)
  assert.match(report, /Sem declaração: 1 \(50,0%\)/)
})
