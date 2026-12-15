// Utilitários compartilhados por sync-contract.mjs e check-drift.mjs.
// O contrato é SEMPRE derivado dos arquivos canônicos: nada de texto normativo nasce aqui.
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export const MARKER = '<!-- workflow-levels:v1 -->'
export const SOURCE_DECISION = 'instructions/workflow-decision.md'
export const SOURCE_AGENTS = 'AGENTS.md'
export const CONTRACT_PATH = 'contract/workflow-levels.md'
export const TS_PATH = 'src/contract.ts'

/** Raiz dos arquivos canônicos; WORKFLOW_CANONICAL_DIR permite testar com uma cópia. */
export function canonicalDir() {
  return process.env.WORKFLOW_CANONICAL_DIR || path.join(os.homedir(), '.config', 'opencode')
}

export function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function normalize(text) {
  return text.replace(/\r\n/g, '\n').replace(/\s+$/, '')
}

/** Extrai de AGENTS.md as seções do cartão de perguntas e do encerramento de tarefa. */
export function extractAgentsSections(markdown) {
  const lines = markdown.split('\n')
  const kept = []
  let keep = false
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      keep = /Cart[õo]es de perguntas|Encerramento de tarefa/i.test(line)
    }
    if (keep) kept.push(line)
  }
  return normalize(kept.join('\n'))
}

/** Corpo copiado literalmente dos dois canônicos, na ordem fixa. */
export function buildBody(decisionMarkdown, agentsMarkdown) {
  return [
    '# Níveis de execução (cópia verificável)',
    '',
    'Texto copiado dos arquivos canônicos. Não edite aqui: edite o canônico e rode',
    '`node scripts/sync-contract.mjs`.',
    '',
    '## `instructions/workflow-decision.md`',
    '',
    normalize(decisionMarkdown),
    '',
    '## `AGENTS.md` — cartões de perguntas e encerramento de tarefa',
    '',
    extractAgentsSections(normalize(agentsMarkdown)),
    ''
  ].join('\n')
}

/** Arquivo contract/workflow-levels.md completo (cabeçalho + corpo). */
export function buildContractFile(body, generatedAt = new Date().toISOString()) {
  return [
    MARKER,
    `<!-- sources: ~/.config/opencode/${SOURCE_DECISION}; ~/.config/opencode/${SOURCE_AGENTS} -->`,
    `<!-- generatedAt: ${generatedAt} -->`,
    `<!-- sha256: ${sha256(body.trimEnd())} -->`,
    '',
    body,
    ''
  ].join('\n')
}

/** Constante embarcada que o worker usa em runtime (o worker não lê arquivos). */
export function buildContractModule(body) {
  const text = buildContractFile(body, 'generated')
  return [
    '// Gerado por scripts/sync-contract.mjs a partir dos arquivos canônicos.',
    '// Não edite à mão: rode `node scripts/sync-contract.mjs`.',
    '',
    `export const CONTRACT_MARKER = ${JSON.stringify(MARKER)}`,
    `export const CONTRACT_SHA256 = ${JSON.stringify(sha256(body.trimEnd()))}`,
    `export const CONTRACT_TEXT = ${JSON.stringify(text)}`,
    ''
  ].join('\n')
}

/** Separa cabeçalho e corpo de um arquivo de contrato já existente. */
export function splitContractFile(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const hashLine = lines.find((line) => line.startsWith('<!-- sha256: '))
  const hash = hashLine ? hashLine.slice('<!-- sha256: '.length, -' -->'.length) : null
  const headerEnd = lines.indexOf('')
  const body = headerEnd === -1 ? '' : lines.slice(headerEnd + 1).join('\n')
  return { hash, body }
}

/** Primeira divergência entre duas listas de linhas, para a mensagem de erro. */
export function firstDivergence(expected, actual) {
  const a = expected.replace(/\r\n/g, '\n').split('\n')
  const b = actual.replace(/\r\n/g, '\n').split('\n')
  const size = Math.max(a.length, b.length)
  for (let index = 0; index < size; index += 1) {
    if ((a[index] ?? '') !== (b[index] ?? '')) {
      return {
        line: index + 1,
        expected: (a[index] ?? '<fim do arquivo>').slice(0, 160),
        actual: (b[index] ?? '<fim do arquivo>').slice(0, 160)
      }
    }
  }
  return null
}

export async function readCanonical(dir = canonicalDir()) {
  const [decision, agents] = await Promise.all([
    readFile(path.join(dir, SOURCE_DECISION), 'utf8'),
    readFile(path.join(dir, SOURCE_AGENTS), 'utf8')
  ])
  return { decision, agents }
}
