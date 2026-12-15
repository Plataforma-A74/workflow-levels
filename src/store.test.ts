import { assert, test } from 'orca/testing'
import {
  MAX_DISPATCHES,
  RETENTION_MS,
  appendDispatch,
  levelKey,
  parseDispatchLog,
  parseLevelRecord,
  pruneDispatches,
  type DispatchEntry
} from './store'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 15, 12, 0, 0)

function entry(at: number, terminalId = 't1'): DispatchEntry {
  return { at, terminalId, inputKind: 'driving', declared: null, decision: 'injected' }
}

test('levelKey identifica a sessão pelo terminal', () => {
  assert.equal(levelKey('abc'), 'level:abc')
})

test('parseLevelRecord aceita registro válido e rejeita inválido', () => {
  assert.deepEqual(parseLevelRecord({ level: 2, origin: 'operator', at: NOW, workspaceId: 'w1' }), {
    level: 2,
    origin: 'operator',
    at: NOW,
    workspaceId: 'w1'
  })
  assert.equal(parseLevelRecord({ level: 4, origin: 'agent', at: NOW }), null)
  assert.equal(parseLevelRecord({ level: 1, origin: 'robô', at: NOW }), null)
  assert.equal(parseLevelRecord({ level: 1, origin: 'agent' }), null)
  assert.equal(parseLevelRecord(null), null)
})

test('parseDispatchLog descarta linhas corrompidas sem perder as válidas', () => {
  const log = parseDispatchLog([
    { at: NOW, terminalId: 't1', inputKind: 'driving', declared: 2, decision: 'pass' },
    { at: NOW, terminalId: '', inputKind: 'driving', declared: null, decision: 'pass' },
    { at: NOW, terminalId: 't2', inputKind: 'x', declared: null, decision: 'pass' },
    { at: NOW, terminalId: 't3', inputKind: 'launch', declared: 5, decision: 'denied' },
    'lixo'
  ])
  assert.equal(log.length, 1)
  assert.equal(log[0].terminalId, 't1')
})

test('pruneDispatches remove registros com mais de 30 dias', () => {
  const kept = entry(NOW - 29 * DAY, 'dentro')
  const cutoff = entry(NOW - RETENTION_MS, 'limite')
  const old = entry(NOW - 31 * DAY, 'fora')
  const pruned = pruneDispatches([old, kept, cutoff], NOW)
  assert.deepEqual(
    pruned.map((item) => item.terminalId),
    ['dentro', 'limite']
  )
})

test('appendDispatch aplica expurgo e teto de segurança', () => {
  const many: DispatchEntry[] = []
  for (let index = 0; index < MAX_DISPATCHES + 10; index += 1) {
    many.push(entry(NOW - index, `t${index}`))
  }
  const result = appendDispatch(many, entry(NOW, 'novo'), NOW)
  assert.equal(result.length, MAX_DISPATCHES)
  assert.equal(result[result.length - 1].terminalId, 'novo')
  assert.equal(result[0].terminalId, 't11')
})
