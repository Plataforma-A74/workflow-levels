import type { JsonValue } from 'orca/worker'
import type { Level } from './settings'

export const SCHEMA_VERSION = 1
export const RETENTION_MS = 30 * 24 * 60 * 60 * 1000
export const MAX_DISPATCHES = 5000

export type DeclarationOrigin = 'agent' | 'operator'
export type DispatchDecision = 'pass' | 'injected' | 'denied' | 'failed'
export type InputKind = 'driving' | 'orchestration' | 'launch'

export type LevelRecord = {
  level: Level
  origin: DeclarationOrigin
  at: number
  workspaceId?: string
}

export type DispatchEntry = {
  at: number
  terminalId: string
  workspaceId?: string
  inputKind: InputKind
  declared: Level | null
  decision: DispatchDecision
}

export function levelKey(terminalId: string): string {
  return `level:${terminalId}`
}

function isLevel(value: unknown): value is Level {
  return value === 1 || value === 2 || value === 3
}

function isRecord(value: JsonValue | null): value is { [key: string]: JsonValue } {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseLevelRecord(value: JsonValue | null): LevelRecord | null {
  if (!isRecord(value)) return null
  const { level, origin, at, workspaceId } = value
  if (!isLevel(level)) return null
  if (origin !== 'agent' && origin !== 'operator') return null
  if (typeof at !== 'number' || !Number.isFinite(at)) return null
  return {
    level,
    origin,
    at,
    ...(typeof workspaceId === 'string' ? { workspaceId } : {})
  }
}

function parseDispatchEntry(value: JsonValue): DispatchEntry | null {
  if (!isRecord(value)) return null
  const { at, terminalId, workspaceId, inputKind, declared, decision } = value
  if (typeof at !== 'number' || !Number.isFinite(at)) return null
  if (typeof terminalId !== 'string' || terminalId.length === 0) return null
  if (inputKind !== 'driving' && inputKind !== 'orchestration' && inputKind !== 'launch') return null
  if (declared !== null && !isLevel(declared)) return null
  if (decision !== 'pass' && decision !== 'injected' && decision !== 'denied' && decision !== 'failed') {
    return null
  }
  return {
    at,
    terminalId,
    ...(typeof workspaceId === 'string' ? { workspaceId } : {}),
    inputKind,
    declared: isLevel(declared) ? declared : null,
    decision
  }
}

export function parseDispatchLog(value: JsonValue | null): DispatchEntry[] {
  if (!Array.isArray(value)) return []
  const entries: DispatchEntry[] = []
  for (const item of value) {
    const entry = parseDispatchEntry(item)
    if (entry) entries.push(entry)
  }
  return entries
}

/** Remove registros com mais de 30 dias e aplica o teto de segurança. */
export function pruneDispatches(entries: DispatchEntry[], now: number): DispatchEntry[] {
  const fresh = entries.filter((entry) => now - entry.at <= RETENTION_MS)
  return fresh.length > MAX_DISPATCHES ? fresh.slice(fresh.length - MAX_DISPATCHES) : fresh
}

export function appendDispatch(
  entries: DispatchEntry[],
  entry: DispatchEntry,
  now: number
): DispatchEntry[] {
  return pruneDispatches([...entries, entry], now)
}
