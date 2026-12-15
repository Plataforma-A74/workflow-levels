// Gera contract/workflow-levels.md e src/contract.ts a partir dos arquivos canônicos.
// Uso: node scripts/sync-contract.mjs [--check]  (--check é o mesmo que check-drift.mjs)
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  CONTRACT_PATH,
  TS_PATH,
  buildBody,
  buildContractFile,
  buildContractModule,
  canonicalDir,
  readCanonical
} from './contract-lib.mjs'

const root = path.resolve(import.meta.dirname, '..')

async function main() {
  const dir = canonicalDir()
  let sources
  try {
    sources = await readCanonical(dir)
  } catch (error) {
    console.error(`Não foi possível ler os arquivos canônicos em ${dir}: ${error.message}`)
    console.error('Defina WORKFLOW_CANONICAL_DIR apontando para a pasta que contém AGENTS.md e instructions/.')
    process.exit(1)
  }

  const body = buildBody(sources.decision, sources.agents)
  const contractFile = buildContractFile(body)
  const moduleFile = buildContractModule(body)

  await mkdir(path.join(root, 'contract'), { recursive: true })
  await writeFile(path.join(root, CONTRACT_PATH), contractFile, 'utf8')
  await writeFile(path.join(root, TS_PATH), moduleFile, 'utf8')

  console.log(`Contrato sincronizado de ${dir}`)
  console.log(`  ${CONTRACT_PATH} (${body.split('\n').length} linhas)`)
  console.log(`  ${TS_PATH}`)
}

await main()
