// Falha quando a cópia embarcada diverge do texto canônico vigente (FR-009).
// Sem canônico no ambiente (CI sem OpenCode), apenas avisa e sai 0.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  CONTRACT_PATH,
  MARKER,
  TS_PATH,
  buildBody,
  buildContractModule,
  canonicalDir,
  firstDivergence,
  readCanonical,
  sha256,
  splitContractFile
} from './contract-lib.mjs'

const root = path.resolve(import.meta.dirname, '..')
let failed = false

function fail(message) {
  failed = true
  console.error(`FALHOU: ${message}`)
}

async function readIfExists(file) {
  try {
    return await readFile(file, 'utf8')
  } catch {
    return null
  }
}

async function main() {
  const dir = canonicalDir()
  let sources
  try {
    sources = await readCanonical(dir)
  } catch {
    console.warn(`AVISO: sem arquivos canônicos em ${dir}; verificação de divergência ignorada.`)
    console.warn('Defina WORKFLOW_CANONICAL_DIR para verificar uma cópia.')
    return
  }

  const expectedBody = buildBody(sources.decision, sources.agents)
  const expectedHash = sha256(expectedBody.trimEnd())

  const contractText = await readIfExists(path.join(root, CONTRACT_PATH))
  if (!contractText) {
    fail(`${CONTRACT_PATH} não existe; rode node scripts/sync-contract.mjs`)
  } else {
    const { hash, body } = splitContractFile(contractText)
    if (!contractText.startsWith(`${MARKER}\n`)) {
      fail(`${CONTRACT_PATH}: marcador do cabeçalho não confere`)
    }
    if (/^<!-- (?:sources|generatedAt):/m.test(contractText)) {
      fail(`${CONTRACT_PATH}: metadados sources/generatedAt não são permitidos`)
    }
    if (hash !== expectedHash) {
      fail(`${CONTRACT_PATH}: hash do cabeçalho não confere com o canônico`)
    }
    if (body.replace(/\s+$/, '') !== expectedBody.replace(/\s+$/, '')) {
      const diff = firstDivergence(expectedBody, body)
      fail(
        `${CONTRACT_PATH} diverge do canônico na linha ${diff?.line ?? '?'}: esperado "${diff?.expected ?? ''}", encontrado "${diff?.actual ?? ''}"`
      )
    }
  }

  const moduleText = await readIfExists(path.join(root, TS_PATH))
  if (!moduleText) {
    fail(`${TS_PATH} não existe; rode node scripts/sync-contract.mjs`)
  } else if (moduleText.replace(/\r\n/g, '\n') !== buildContractModule(expectedBody).replace(/\r\n/g, '\n')) {
    const diff = firstDivergence(buildContractModule(expectedBody), moduleText)
    fail(
      `${TS_PATH} diverge do canônico na linha ${diff?.line ?? '?'}: esperado "${diff?.expected ?? ''}", encontrado "${diff?.actual ?? ''}"`
    )
  }

  if (!failed) {
    console.log(`Contrato em dia com ${dir} (sha256 ${expectedHash.slice(0, 12)}…)`)
  }
}

await main()
process.exit(failed ? 1 : 0)
