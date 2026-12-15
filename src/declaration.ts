import type { Level } from './settings'

export const CONTRACT_MARKER = '<!-- workflow-levels:v1 -->'

// Aceita "Nível 1", "Nível: 2", "nível = 3", "Nível de execução 2".
// "Níveis 1/2/3" (plural) e "Nível 4" não contam como declaração.
const LEVEL_PATTERN_SOURCE = /\bn[íi]vel\s*(?:de\s+execu[çc][ãa]o\s*)?[:=]?\s*([0-9])\b/gi

/** Nível declarado no texto, ou null quando não há declaração válida (1, 2 ou 3). */
export function detectLevel(prompt: string): Level | null {
  const pattern = new RegExp(LEVEL_PATTERN_SOURCE.source, LEVEL_PATTERN_SOURCE.flags)
  let match: RegExpExecArray | null = pattern.exec(prompt)
  while (match !== null) {
    const value = Number(match[1])
    if (value === 1 || value === 2 || value === 3) return value
    match = pattern.exec(prompt)
  }
  return null
}

export function hasContractMarker(prompt: string): boolean {
  return prompt.includes(CONTRACT_MARKER)
}

/**
 * Bloco anexado ao prompt. O texto normativo vem do contrato gerado; aqui só há
 * o enquadramento e a exigência de declarar o nível.
 */
export function buildInjection(contractText: string, defaultLevel: Level): string {
  return [
    '',
    '',
    '[Workflow de níveis — contrato aplicável a esta tarefa]',
    '',
    `Antes de agir, declare o nível de execução na primeira linha da resposta: Nível 1 (execução direta), Nível 2 (Spec Kit) ou Nível 3 (Spec Kit + Ensemble). Nível sugerido para começar: ${defaultLevel} — a sugestão não substitui a declaração.`,
    '',
    contractText.trim()
  ].join('\n')
}
