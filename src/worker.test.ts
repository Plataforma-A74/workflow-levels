import type { TestWorker } from 'orca/testing'
import { assert, hostError, mockHost, mountWorker, test } from 'orca/testing'
import * as main from './worker'

type Kind = 'driving' | 'orchestration' | 'launch'

type HostOptions = {
  settings?: Record<string, string | number | boolean>
  results?: Record<string, unknown>
}

const WORKSPACE = {
  id: 'w1',
  kind: 'worktree' as const,
  name: 'AnaliseAI',
  project: 'AnaliseAI',
  projectId: 'p1',
  path: 'C:/repos/AnaliseAI',
  branch: 'main',
  hostId: 'local' as const
}

const AGENT = {
  terminalId: 't1',
  title: 'agente',
  agent: 'opencode',
  state: 'working' as const,
  stateStartedAt: 1
}

function hostFor(options: HostOptions = {}) {
  return mockHost({
    settings: {
      enforcement: 'advisory',
      defaultLevel: 1,
      projects: '',
      notifyOnDeny: false,
      ...(options.settings ?? {})
    },
    results: {
      'workspace.list': { workspaces: [WORKSPACE], truncated: false },
      'terminal.list': () => ({ terminals: [{ id: 't1', title: 'agente' }], truncated: false }),
      'agents.list': () => ({ agents: [AGENT] }),
      'workspace.readContext': {
        workspaceId: 'w1',
        branch: 'main',
        displayName: 'AnaliseAI',
        terminals: [{ id: 't1', title: 'agente' }]
      },
      ...(options.results ?? {})
    }
  })
}

async function mount(options: HostOptions = {}) {
  const host = hostFor(options)
  const worker = await mountWorker(main, { host })
  return { worker, host }
}

function event(prompt: string, inputKind: Kind = 'driving') {
  return { agent: 'opencode', terminalId: 't1', prompt, inputKind }
}

async function logOf(worker: TestWorker): Promise<Array<Record<string, unknown>>> {
  await main.flushStore()
  const value = worker.host.data().storage['dispatch.log']
  return Array.isArray(value) ? (value as Array<Record<string, unknown>>) : []
}

test('injeta o contrato quando o dispatch não traz declaração', async () => {
  const { worker } = await mount()
  const decision = await worker.hooks.fire('agent.prompt.before', event('Implemente o cadastro', 'orchestration'))

  assert.equal(decision.kind, 'continue')
  if (decision.kind !== 'continue') return
  assert.match(decision.event.prompt, /^Implemente o cadastro/)
  assert.match(decision.event.prompt, /<!-- workflow-levels:v1 -->/)
  assert.match(decision.event.prompt, /Nível sugerido para começar: 1/)

  const log = await logOf(worker)
  assert.equal(log.at(-1)?.decision, 'injected')
  assert.equal(log.at(-1)?.declared, null)
  assert.equal(log.at(-1)?.workspaceId, 'w1')
})

test('não reinjeta quando o marcador do contrato já está no prompt', async () => {
  const { worker } = await mount()
  const prompt = 'Nível 2\n\n<!-- workflow-levels:v1 -->\n# contrato'
  const decision = await worker.hooks.fire('agent.prompt.before', event(prompt, 'orchestration'))

  assert.equal(decision.kind, 'continue')
  if (decision.kind !== 'continue') return
  assert.equal(decision.event.prompt, prompt)

  const log = await logOf(worker)
  assert.equal(log.at(-1)?.decision, 'pass')
  assert.equal(log.at(-1)?.declared, 2)
})

test('registra a declaração do agente na sessão', async () => {
  const { worker } = await mount()
  await worker.hooks.fire('agent.prompt.before', event('Nível 2 — Spec Kit: implemente', 'orchestration'))
  await main.flushStore()

  const storage = worker.host.data().storage
  const level = storage['level:t1'] as Record<string, unknown>
  assert.equal(level.level, 2)
  assert.equal(level.origin, 'agent')
  assert.equal(level.workspaceId, 'w1')
})

test('modo desligado não injeta nem registra', async () => {
  const { worker } = await mount({ settings: { enforcement: 'off' } })
  const decision = await worker.hooks.fire('agent.prompt.before', event('Implemente sem nível', 'orchestration'))

  assert.equal(decision.kind, 'continue')
  if (decision.kind !== 'continue') return
  assert.equal(decision.event.prompt, 'Implemente sem nível')
  assert.deepEqual(await logOf(worker), [])
})

test('modo bloqueante recusa orquestração sem declaração e notifica', async () => {
  const { worker } = await mount({ settings: { enforcement: 'blocking', notifyOnDeny: true } })
  const decision = await worker.hooks.fire('agent.prompt.before', event('Dispatch sem nível', 'orchestration'))

  assert.equal(decision.kind, 'deny')
  const log = await logOf(worker)
  assert.equal(log.at(-1)?.decision, 'denied')
  assert.equal(worker.host.callsOf('notifications.show').length, 1)
})

test('declaração do operador libera o bloqueio até ser limpa', async () => {
  const { worker } = await mount({ settings: { enforcement: 'blocking' } })
  const reply = await worker.command('workflow.nivel.2')
  assert.match(String(reply), /Nível 2 definido/)

  const decision = await worker.hooks.fire('agent.prompt.before', event('Dispatch de orquestração', 'orchestration'))
  assert.equal(decision.kind, 'continue')

  const log = await logOf(worker)
  assert.equal(log.at(-1)?.decision, 'injected')
  assert.equal(log.at(-1)?.declared, 2)
})

test('prompt de condução (driving) nunca é recusado, mesmo em bloqueante', async () => {
  const { worker } = await mount({ settings: { enforcement: 'blocking' } })
  const decision = await worker.hooks.fire('agent.prompt.before', event('continue a tarefa', 'driving'))
  assert.equal(decision.kind, 'continue')
})

test('nível padrão não satisfaz o gate do modo bloqueante', async () => {
  const { worker } = await mount({ settings: { enforcement: 'blocking', defaultLevel: 3 } })
  const decision = await worker.hooks.fire('agent.prompt.before', event('Dispatch sem nível', 'launch'))
  assert.equal(decision.kind, 'deny')
})

test('falha ao gravar estado não derruba o dispatch', async () => {
  const { worker } = await mount({
    results: {
      'storage.set': () => {
        throw hostError('action_failed', 'disco indisponível')
      }
    }
  })
  const decision = await worker.hooks.fire('agent.prompt.before', event('Implemente', 'orchestration'))
  assert.equal(decision.kind, 'continue')
  await main.flushStore()
})

test('guardPrompt deixa passar e reporta a falha (falha aberta)', () => {
  let captured: unknown = null
  const result = main.guardPrompt(
    () => {
      throw new Error('boom')
    },
    (error) => {
      captured = error
    }
  )
  assert.equal(result, undefined)
  assert.ok(captured instanceof Error)
})

test('comandos de nível atualizam o indicador e podem ser limpos', async () => {
  const { worker } = await mount()
  await worker.command('workflow.nivel.2')
  let calls = worker.host.callsOf('statusBar.update') as Array<Record<string, unknown>>
  assert.equal(calls.at(-1)?.text, 'N2')
  assert.equal(calls.at(-1)?.tone, 'warning')

  await worker.command('workflow.nivel.limpar')
  calls = worker.host.callsOf('statusBar.update') as Array<Record<string, unknown>>
  assert.equal(calls.at(-1)?.text, 'N?')
  assert.equal(calls.at(-1)?.tone, 'neutral')
})

test('sem agente em foco o comando responde com instrução e não grava', async () => {
  const { worker } = await mount({ results: { 'workspace.readContext': null } })
  const reply = await worker.command('workflow.nivel.3')
  assert.match(String(reply), /Nenhum agente em foco/)
  assert.equal(worker.host.data().storage['level:t1'], undefined)
})

test('workspace.changed recalcula o indicador', async () => {
  const { worker } = await mount()
  await worker.command('workflow.nivel.3')
  await worker.emit('workspace.changed', {
    context: {
      workspaceId: 'w1',
      branch: 'main',
      displayName: 'AnaliseAI',
      terminals: [{ id: 't1', title: 'agente' }]
    }
  })
  const calls = worker.host.callsOf('statusBar.update') as Array<Record<string, unknown>>
  assert.equal(calls.at(-1)?.text, 'N3')
  assert.equal(calls.at(-1)?.tone, 'danger')
})

test('relatório do comando mede adesão e lista sessões sem evento', async () => {
  const { worker } = await mount()
  await worker.hooks.fire('agent.prompt.before', event('Primeiro dispatch', 'driving'))
  await worker.hooks.fire('agent.prompt.before', event('Nível 2 — segundo dispatch', 'orchestration'))

  const report = String(await worker.command('workflow.relatorio'))
  assert.match(report, /Adesão — 14 e 30 dias \(modo consultivo\)/)
  assert.match(report, /Sem declaração: 1 \(50,0%\) em 30d/)
  assert.match(report, /Nível atual: N2 ×1/)
  assert.match(report, /Sem evento observado: 0 sessões/)
})
