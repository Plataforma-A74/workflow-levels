import type { JsonValue, OrcaWorkerApi, PluginHooks } from 'orca/worker'
import { CONTRACT_TEXT } from './contract'
import { buildInjection, detectLevel, hasContractMarker } from './declaration'
import { buildReport, type ReportSession } from './report'
import {
  DEFAULT_SETTINGS,
  describeEnforcement,
  matchProject,
  parseSettings,
  type Level,
  type PluginSettings
} from './settings'
import {
  SCHEMA_VERSION,
  appendDispatch,
  levelKey,
  parseDispatchLog,
  parseLevelRecord,
  pruneDispatches,
  type DispatchDecision,
  type LevelRecord
} from './store'

const STATUS_ITEM_ID = 'level'
const DISPATCH_LOG_KEY = 'dispatch.log'
const NO_AGENT_MESSAGE =
  'Nenhum agente em foco. Foque o terminal de um agente e rode o comando de novo.'

type WorkspaceInfo = { id: string; path: string; name: string }
type TerminalMapping = { workspaceId: string; path: string }

type Cache = {
  settings: PluginSettings
  levels: Map<string, LevelRecord>
  dispatches: ReturnType<typeof parseDispatchLog>
  terminals: Map<string, TerminalMapping>
  workspaces: WorkspaceInfo[]
}

type HookEvent = PluginHooks['agent.prompt.before']['event']
type FocusedContext = {
  workspaceId?: string
  branch: string
  displayName: string
  terminals: { id: string; title?: string }[]
} | null

let api: OrcaWorkerApi | null = null
let cache: Cache = emptyCache()
let pendingWrites: Promise<unknown>[] = []
const warnedUnknownTerminals = new Set<string>()

function emptyCache(): Cache {
  return {
    settings: { ...DEFAULT_SETTINGS },
    levels: new Map(),
    dispatches: [],
    terminals: new Map(),
    workspaces: []
  }
}

function shortId(value: string): string {
  return value.length > 10 ? value.slice(0, 10) : value
}

function logError(message: string, error: unknown): void {
  const detail = error instanceof Error ? error.message : String(error)
  api?.log(`[workflow-levels] ${message}: ${detail}`)
}

/** Escritas nunca bloqueiam a decisão do hook; falham apenas no log. */
function queueWrite(run: () => Promise<unknown>): void {
  const task = run().catch((error) => logError('falha ao gravar estado', error))
  pendingWrites.push(task)
  if (pendingWrites.length > 64) pendingWrites = pendingWrites.slice(-32)
}

/** Espera as escritas pendentes (usado nos testes e no comando de relatório). */
export async function flushStore(): Promise<void> {
  const tasks = pendingWrites.splice(0)
  await Promise.all(tasks)
}

/**
 * Executa a decisão e, se ela lançar, registra a falha e deixa o dispatch passar
 * (falha aberta em todos os modos — FR-014; ver plan.md > Complexity Tracking).
 */
export function guardPrompt<T>(run: () => T, onError: (error: unknown) => void): T | undefined {
  try {
    return run()
  } catch (error) {
    onError(error)
    return undefined
  }
}

export default async function activate(orca: OrcaWorkerApi): Promise<void> {
  api = orca
  cache = emptyCache()
  warnedUnknownTerminals.clear()

  await hydrate(orca)
  registerHook(orca)
  registerCommands(orca)

  orca.events.on('workspace.changed', async () => {
    await refreshWorkspaces(orca)
    await refreshStatusBar()
  })
  orca.events.on('agent.status.changed', async (payload) => {
    const workspaceId = payload.workspaceListId ?? payload.workspaceId
    if (payload.terminalId && workspaceId) {
      const workspace = cache.workspaces.find((item) => item.id === workspaceId)
      if (workspace) {
        cache.terminals.set(payload.terminalId, { workspaceId: workspace.id, path: workspace.path })
      }
    }
    await refreshStatusBar()
  })

  await refreshStatusBar()
  orca.log(`[workflow-levels] ativo — modo ${describeEnforcement(cache.settings.enforcement)}`)
}

async function hydrate(orca: OrcaWorkerApi): Promise<void> {
  try {
    cache.settings = parseSettings(await orca.settings.get())
  } catch (error) {
    logError('não foi possível ler as configurações; usando padrões', error)
  }

  try {
    const keys = await orca.storage.keys()
    for (const key of keys) {
      if (!key.startsWith('level:')) continue
      const record = parseLevelRecord(await orca.storage.get(key))
      if (record) cache.levels.set(key.slice('level:'.length), record)
    }
  } catch (error) {
    logError('não foi possível ler os níveis gravados', error)
  }

  try {
    const raw = await orca.storage.get(DISPATCH_LOG_KEY)
    cache.dispatches = pruneDispatches(parseDispatchLog(raw), Date.now())
  } catch (error) {
    logError('não foi possível ler o histórico de dispatches', error)
  }

  try {
    await orca.storage.set('schema.version', SCHEMA_VERSION)
  } catch (error) {
    logError('não foi possível gravar a versão do schema', error)
  }

  orca.settings.onDidChange(() => {
    void orca.settings
      .get()
      .then((raw) => {
        cache.settings = parseSettings(raw)
        return refreshStatusBar()
      })
      .catch((error) => logError('falha ao reler as configurações', error))
  })

  await refreshWorkspaces(orca)
}

async function refreshWorkspaces(orca: OrcaWorkerApi): Promise<void> {
  try {
    const { workspaces } = await orca.host.call('workspace.list', {})
    const infos: WorkspaceInfo[] = []
    const terminals = new Map<string, TerminalMapping>()
    for (const workspace of workspaces) {
      infos.push({ id: workspace.id, path: workspace.path, name: workspace.name })
      try {
        const listed = await orca.host.call('terminal.list', { workspaceId: workspace.id })
        for (const terminal of listed.terminals) {
          terminals.set(terminal.id, { workspaceId: workspace.id, path: workspace.path })
        }
      } catch (error) {
        logError(`não foi possível listar terminais de ${workspace.name}`, error)
      }
    }
    cache.workspaces = infos
    cache.terminals = terminals
  } catch (error) {
    logError('não foi possível mapear os workspaces', error)
  }
}

function mappingFor(terminalId: string): TerminalMapping | undefined {
  return cache.terminals.get(terminalId)
}

function recordDispatch(
  event: HookEvent,
  declared: Level | null,
  decision: DispatchDecision,
  mapping: TerminalMapping | undefined
): void {
  const now = Date.now()
  cache.dispatches = appendDispatch(
    cache.dispatches,
    {
      at: now,
      terminalId: event.terminalId,
      ...(mapping ? { workspaceId: mapping.workspaceId } : {}),
      inputKind: event.inputKind,
      declared,
      decision
    },
    now
  )
  const snapshot = cache.dispatches as unknown as JsonValue
  const target = api
  if (!target) return
  queueWrite(() => target.storage.set(DISPATCH_LOG_KEY, snapshot))
}

function saveLevel(
  terminalId: string,
  level: Level,
  origin: LevelRecord['origin'],
  workspaceId: string | undefined
): void {
  const record: LevelRecord = { level, origin, at: Date.now(), ...(workspaceId ? { workspaceId } : {}) }
  cache.levels.set(terminalId, record)
  const target = api
  if (!target) return
  const value = record as unknown as JsonValue
  queueWrite(() => target.storage.set(levelKey(terminalId), value))
}

function notify(title: string, body: string): void {
  const target = api
  if (!target || !cache.settings.notifyOnDeny) return
  queueWrite(() => target.host.call('notifications.show', { title, body }))
}

function denyReason(): string {
  return [
    'Declare o nível de execução antes de despachar esta tarefa (Nível 1, 2 ou 3).',
    'O modo bloqueante está ativo e o dispatch veio sem declaração.',
    'Use a paleta: "Workflow: definir nível 1/2/3 nesta sessão".'
  ].join(' ')
}

function decide(event: HookEvent): { kind: 'pass' } | { kind: 'inject'; prompt: string } | { kind: 'deny' } {
  const settings = cache.settings
  if (settings.enforcement === 'off') return { kind: 'pass' }

  const mapping = mappingFor(event.terminalId)
  if (settings.projects.length > 0) {
    if (!mapping) {
      // Terminal fora de qualquer workspace conhecido: com restrição ativa, não atua (uma vez no log).
      if (!warnedUnknownTerminals.has(event.terminalId)) {
        warnedUnknownTerminals.add(event.terminalId)
        api?.log(
          `[workflow-levels] terminal ${shortId(event.terminalId)} sem workspace conhecido; dispatch não atendido por causa da restrição de projetos`
        )
      }
      return { kind: 'pass' }
    }
    if (!matchProject(settings.projects, mapping.path)) return { kind: 'pass' }
  }

  const declaredInPrompt = detectLevel(event.prompt)
  const current = mapping ? cache.levels.get(event.terminalId) : undefined
  const vigente = declaredInPrompt ?? current?.level ?? null

  if (hasContractMarker(event.prompt)) {
    recordDispatch(event, vigente, 'pass', mapping)
    return { kind: 'pass' }
  }

  if (declaredInPrompt !== null) {
    saveLevel(event.terminalId, declaredInPrompt, 'agent', mapping?.workspaceId)
    recordDispatch(event, declaredInPrompt, 'pass', mapping)
    void refreshStatusBar()
    return { kind: 'pass' }
  }

  const blockingScope = event.inputKind === 'orchestration' || event.inputKind === 'launch'
  if (settings.enforcement === 'blocking' && blockingScope && vigente === null) {
    recordDispatch(event, null, 'denied', mapping)
    notify(
      'Dispatch recusado: nível não declarado',
      `O dispatch para o terminal ${shortId(event.terminalId)} foi recusado. Defina o nível pela paleta e tente de novo.`
    )
    return { kind: 'deny' }
  }

  // Sem declaração no prompt: injeta o contrato. Declaração vigente da sessão satisfaz o gate.
  recordDispatch(event, vigente, 'injected', mapping)
  return { kind: 'inject', prompt: event.prompt + buildInjection(CONTRACT_TEXT, settings.defaultLevel) }
}

function recordFailure(event: HookEvent, error: unknown): void {
  logError('falha ao decidir o dispatch; seguindo com falha aberta', error)
  const mapping = mappingFor(event.terminalId)
  recordDispatch(event, detectLevel(event.prompt), 'failed', mapping)
  notify(
    'Plugin de níveis falhou',
    `O dispatch seguiu sem a verificação do plugin. Detalhe: ${
      error instanceof Error ? error.message : String(error)
    }`
  )
}

function registerHook(orca: OrcaWorkerApi): void {
  orca.hooks.on('agent.prompt.before', (event, next) =>
    guardPrompt(
      () => {
        const decision = decide(event)
        if (decision.kind === 'inject') return next({ ...event, prompt: decision.prompt })
        if (decision.kind === 'deny') return { deny: denyReason() }
        return undefined
      },
      (error) => recordFailure(event, error)
    )
  )
}

async function resolveSession(
  orca: OrcaWorkerApi
): Promise<{ terminalId: string; workspaceId?: string } | null> {
  let context: FocusedContext = null
  try {
    context = await orca.host.call('workspace.readContext', {})
  } catch (error) {
    logError('não foi possível ler o workspace em foco', error)
  }
  if (!context) return null

  const inContext = new Set(context.terminals.map((terminal) => terminal.id))
  try {
    const { agents } = await orca.host.call('agents.list', { workspaceId: context.workspaceId })
    const withTerminal = agents.filter((agent) => agent.terminalId)
    const chosen = withTerminal.find((agent) => inContext.has(agent.terminalId!)) ?? withTerminal[0]
    if (chosen?.terminalId) {
      return { terminalId: chosen.terminalId, workspaceId: context.workspaceId }
    }
  } catch (error) {
    logError('não foi possível listar os agentes do workspace em foco', error)
  }

  const fallback = context.terminals[0]
  return fallback ? { terminalId: fallback.id, workspaceId: context.workspaceId } : null
}

function registerCommands(orca: OrcaWorkerApi): void {
  for (const level of [1, 2, 3] as const) {
    orca.commands.register(`workflow.nivel.${level}`, async () => {
      const session = await resolveSession(orca)
      if (!session) return NO_AGENT_MESSAGE
      saveLevel(session.terminalId, level, 'operator', session.workspaceId)
      await refreshStatusBar()
      return `Nível ${level} definido para a sessão ${shortId(session.terminalId)} (origem: operador).`
    })
  }

  orca.commands.register('workflow.nivel.limpar', async () => {
    const session = await resolveSession(orca)
    if (!session) return NO_AGENT_MESSAGE
    const had = cache.levels.delete(session.terminalId)
    queueWrite(() => orca.storage.delete(levelKey(session.terminalId)))
    await refreshStatusBar()
    return had
      ? `Nível removido da sessão ${shortId(session.terminalId)}.`
      : `A sessão ${shortId(session.terminalId)} não tinha nível registrado; nada a limpar.`
  })

  orca.commands.register('workflow.relatorio', async () => {
    await flushStore()
    await refreshWorkspaces(orca)
    const sessions = await collectSessions(orca)
    const now = Date.now()
    cache.dispatches = pruneDispatches(cache.dispatches, now)
    return buildReport({
      now,
      mode: cache.settings.enforcement,
      dispatches: cache.dispatches,
      levels: Object.fromEntries(cache.levels),
      sessions,
      defaultLevel: cache.settings.defaultLevel
    })
  })
}

async function collectSessions(orca: OrcaWorkerApi): Promise<ReportSession[]> {
  const seen = new Map<string, ReportSession>()
  for (const workspace of cache.workspaces) {
    try {
      const { agents } = await orca.host.call('agents.list', { workspaceId: workspace.id })
      for (const agent of agents) {
        if (!agent.terminalId) continue
        seen.set(agent.terminalId, { terminalId: agent.terminalId, workspaceId: workspace.id })
      }
    } catch (error) {
      logError(`não foi possível listar agentes de ${workspace.name}`, error)
    }
  }
  return [...seen.values()]
}

async function refreshStatusBar(): Promise<void> {
  const target = api
  if (!target) return
  try {
    const context = await target.host.call('workspace.readContext', {})
    let terminalId = context?.terminals[0]?.id
    if (context) {
      const inContext = new Set(context.terminals.map((terminal) => terminal.id))
      try {
        const { agents } = await target.host.call('agents.list', {
          workspaceId: context.workspaceId
        })
        const withTerminal = agents.filter((agent) => agent.terminalId && inContext.has(agent.terminalId))
        const preferred =
          withTerminal.find((agent) => cache.levels.has(agent.terminalId!)) ?? withTerminal[0]
        if (preferred?.terminalId) terminalId = preferred.terminalId
      } catch (error) {
        logError('não foi possível resolver o agente em foco para o indicador', error)
      }
    }

    const record = terminalId ? cache.levels.get(terminalId) : undefined
    const text = record ? `N${record.level}` : 'N?'
    const tone = record
      ? record.level === 1
        ? 'accent'
        : record.level === 2
          ? 'warning'
          : 'danger'
      : 'neutral'
    const tooltip = record
      ? `Nível ${record.level} (${record.origin === 'operator' ? 'operador' : 'agente'}) · sugestão padrão N${cache.settings.defaultLevel}`
      : `Nenhum nível declarado · sugestão padrão N${cache.settings.defaultLevel}`

    await target.host.call('statusBar.update', {
      id: STATUS_ITEM_ID,
      text,
      tone,
      tooltip
    })
  } catch (error) {
    logError('não foi possível atualizar o indicador de nível', error)
  }
}
