import type { JsonValue } from 'orca/worker'

export type Level = 1 | 2 | 3
export type Enforcement = 'off' | 'advisory' | 'blocking'

export type PluginSettings = {
  enforcement: Enforcement
  defaultLevel: Level
  projects: string[]
  notifyOnDeny: boolean
}

/** Defaults idênticos aos declarados em orca-plugin.json. */
export const DEFAULT_SETTINGS: PluginSettings = {
  enforcement: 'advisory',
  defaultLevel: 1,
  projects: [],
  notifyOnDeny: true
}

const ENFORCEMENTS: readonly string[] = ['off', 'advisory', 'blocking']

export function parseProjectList(value: JsonValue | undefined): string[] {
  if (typeof value !== 'string') return []
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
}

export function parseSettings(raw: Record<string, JsonValue>): PluginSettings {
  const enforcement = raw.enforcement
  const defaultLevel = raw.defaultLevel
  const notifyOnDeny = raw.notifyOnDeny
  return {
    enforcement:
      typeof enforcement === 'string' && ENFORCEMENTS.includes(enforcement)
        ? (enforcement as Enforcement)
        : DEFAULT_SETTINGS.enforcement,
    defaultLevel: defaultLevel === 2 || defaultLevel === 3 ? defaultLevel : 1,
    projects: parseProjectList(raw.projects),
    notifyOnDeny: typeof notifyOnDeny === 'boolean' ? notifyOnDeny : DEFAULT_SETTINGS.notifyOnDeny
  }
}

export function describeEnforcement(mode: Enforcement): string {
  if (mode === 'off') return 'desligado'
  return mode === 'blocking' ? 'bloqueante' : 'consultivo'
}

const globCache = new Map<string, RegExp>()

function normalizePath(value: string): string {
  return value.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

function globToRegExp(glob: string): RegExp {
  const cached = globCache.get(glob)
  if (cached) return cached

  let normalized = normalizePath(glob)
  let optionalTail = false
  if (normalized.endsWith('/**')) {
    normalized = normalized.slice(0, -3)
    optionalTail = true
  }

  let pattern = '^'
  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index]
    if (char === '*') {
      if (normalized[index + 1] === '*') {
        pattern += '.*'
        index += 1
      } else {
        pattern += '[^/]*'
      }
    } else if (char === '?') {
      pattern += '[^/]'
    } else if ('\\^$.|+()[]{}'.includes(char)) {
      pattern += `\\${char}`
    } else {
      pattern += char
    }
  }
  pattern += optionalTail ? '(/.*)?$' : '$'

  const compiled = new RegExp(pattern)
  globCache.set(glob, compiled)
  return compiled
}

/** Casa o path de um workspace com a lista de globs configurada (vazia = todos). */
export function matchProject(patterns: string[], projectPath: string): boolean {
  if (patterns.length === 0) return true
  const target = normalizePath(projectPath)
  return patterns.some((pattern) => globToRegExp(pattern).test(target))
}
