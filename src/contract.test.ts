import { assert, test } from 'orca/testing'
import { CONTRACT_MARKER, CONTRACT_SHA256, CONTRACT_TEXT } from './contract'

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function bodyOf(text: string): string {
  const lines = text.split('\n')
  const headerEnd = lines.indexOf('')
  return lines.slice(headerEnd + 1).join('\n')
}

test('o contrato embarcado começa com o marcador esperado', () => {
  assert.equal(CONTRACT_TEXT.split('\n')[0], CONTRACT_MARKER)
  assert.doesNotMatch(CONTRACT_TEXT, /^<!-- (?:sources|generatedAt):/m)
  assert.match(CONTRACT_TEXT, /<!-- sha256: [0-9a-f]{64} -->/)
})

test('o cabeçalho mantém somente marcador e hash, seguido do corpo', () => {
  const lines = CONTRACT_TEXT.split('\n')
  assert.equal(lines[0], CONTRACT_MARKER)
  assert.match(lines[1], /^<!-- sha256: [0-9a-f]{64} -->$/)
  assert.equal(lines[2], '')
  assert.equal(bodyOf(CONTRACT_TEXT).startsWith('# Níveis de execução (cópia verificável)'), true)
})

test('o hash embarcado corresponde ao corpo do contrato', async () => {
  assert.equal(await sha256(bodyOf(CONTRACT_TEXT).trimEnd()), CONTRACT_SHA256)
})

test('o corpo cobre os dois canônicos, sem texto normativo local', () => {
  assert.match(CONTRACT_TEXT, /## `instructions\/workflow-decision\.md`/)
  assert.match(CONTRACT_TEXT, /## `AGENTS\.md` — cartões de perguntas e encerramento de tarefa/)
  assert.match(CONTRACT_TEXT, /Nível 1 — execução direta/)
  assert.match(CONTRACT_TEXT, /Cartões de perguntas/)
})
