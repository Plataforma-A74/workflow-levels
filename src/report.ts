import type { Enforcement, Level } from './settings'
import { describeEnforcement } from './settings'
import type { DispatchEntry, LevelRecord } from './store'

const DAY_MS = 24 * 60 * 60 * 1000

export type ReportSession = {
  terminalId: string
  workspaceId?: string
}

export type ReportInput = {
  now: number
  mode: Enforcement
  dispatches: DispatchEntry[]
  levels: Record<string, LevelRecord>
  sessions: ReportSession[]
  defaultLevel: Level
}

function percent(part: number, total: number): string {
  if (total === 0) return '—'
  return `${((part / total) * 100).toFixed(1).replace('.', ',')}%`
}

function within(dispatches: DispatchEntry[], now: number, days: number): DispatchEntry[] {
  return dispatches.filter((entry) => now - entry.at <= days * DAY_MS)
}

function withoutDeclaration(entries: DispatchEntry[]): number {
  return entries.filter((entry) => entry.declared === null).length
}

function countDecision(entries: DispatchEntry[], decision: DispatchEntry['decision']): number {
  return entries.filter((entry) => entry.decision === decision).length
}

function formatDistribution(levels: Record<string, LevelRecord>, sessions: ReportSession[]): string {
  const known = new Set<string>(Object.keys(levels))
  for (const session of sessions) known.add(session.terminalId)
  if (known.size === 0) return 'nenhum registrado'

  const counts: Record<Level, number> = { 1: 0, 2: 0, 3: 0 }
  for (const terminalId of Object.keys(levels)) counts[levels[terminalId].level] += 1
  const ordered = ([1, 2, 3] as const)
    .filter((level) => counts[level] > 0)
    .map((level) => `N${level} ×${counts[level]}`)
  const declared = counts[1] + counts[2] + counts[3]
  const undeclared = Math.max(known.size - declared, 0)
  if (undeclared > 0) ordered.push(`não declarado ×${undeclared}`)
  return ordered.join(', ')
}

/** Texto exibido pelo comando `workflow.relatorio` (contrato: contracts/plugin-surface.md §6). */
export function buildReport(input: ReportInput): string {
  const { now, mode, dispatches, levels, sessions, defaultLevel } = input
  const window30 = within(dispatches, now, 30)
  const window14 = within(dispatches, now, 14)

  const observedSessions = new Set(window30.map((entry) => entry.terminalId))
  const missing30 = withoutDeclaration(window30)
  const missing14 = withoutDeclaration(window14)

  const withoutWorkspace = window30.filter((entry) => !entry.workspaceId).length
  const withoutEvent = sessions.filter(
    (session) => !dispatches.some((entry) => entry.terminalId === session.terminalId)
  ).length

  return [
    `Adesão — 14 e 30 dias (modo ${describeEnforcement(mode)})`,
    `Sessões observadas: ${observedSessions.size} | Dispatches: ${window30.length} (30d) · ${window14.length} (14d)`,
    `Sem declaração: ${missing30} (${percent(missing30, window30.length)}) em 30d · ${missing14} (${percent(
      missing14,
      window14.length
    )}) em 14d — ${countDecision(window30, 'injected')} injetados, ${countDecision(
      window30,
      'denied'
    )} negados, ${countDecision(window30, 'failed')} falhas`,
    `Nível atual: ${formatDistribution(levels, sessions)}`,
    `Sem workspace: ${withoutWorkspace} dispatches`,
    `Sem evento observado: ${withoutEvent} sessões (fora do denominador)`,
    `Nível padrão (sugestão, não conta como declaração): N${defaultLevel}`
  ].join('\n')
}
