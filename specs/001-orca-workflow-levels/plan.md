# Implementation Plan: Plugin Orca — Níveis de Execução

**Branch**: `001-orca-workflow-levels` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-orca-workflow-levels/spec.md`

## Summary

Plugin Orca `trusted-worker` (sem passo de build) que intercepta o hook `agent.prompt.before` para injetar o contrato de níveis 1/2/3 nos dispatches submetidos pelo Orca, registrar a declaração do agente por sessão e, em modo bloqueante, recusar dispatch de orquestração/lançamento sem declaração. O operador acompanha o nível por item de barra de status e ajusta por comandos de paleta; um relatório de adesão lê o histórico retido por 30 dias e mostra as janelas de 14 e 30 dias. O texto do contrato é **gerado** a partir dos arquivos canônicos (`instructions/workflow-decision.md` + seções de `AGENTS.md`), nunca reescrito, e uma verificação automática falha se houver divergência.

## Technical Context

**Language/Version**: TypeScript (transpilado pelo Orca ao carregar; sem build) — Node.js do worker do Orca

**Primary Dependencies**: nenhuma em runtime; `orca/worker` e `orca/testing` apenas como tipos (`.orca/types`, gerados por `orca plugin types`)

**Storage**: store JSON privado do plugin (`storage:own`) para níveis e log de dispatches; `settings:own` para configuração

**Testing**: `orca plugin test` (Node `node:test` via `orca/testing`), `orca plugin validate`, `orca plugin check`, `npx tsc -p .` para tipos

**Target Platform**: Orca desktop 1.4.310 no host local (Windows); manifest `engines.orca >= 1.4.259` (mínimo de `terminal.list`, usado no mapa terminal→workspace)

**Project Type**: plugin de aplicação desktop (`trusted-worker`, um worker único)

**Performance Goals**: decisão do hook abaixo de 50 ms (limite rígido do Orca: 2 s por plugin); nenhuma chamada assíncrona antes de decidir negar

**Constraints**: sem rede; sem leitura de arquivos fora da pasta do plugin (FR-012); uma única entrada de hook por evento (o Orca recusa duplicata); manifest ≤ limites (2.000 arquivos, 50 MiB)

**Scale/Scope**: 1 operador, ~100 dispatches/dia, retenção 30 dias → ≤ ~5.000 registros de dispatch

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

A constituição do repositório ainda é o template sem ratificação (`.specify/memory/constitution.md`). Até ser ratificada, os gates são as restrições da própria spec:

| Gate | Origem | Status |
|---|---|---|
| Não alterar `AGENTS.md`, `workflow-decision.md`, `speckit.*`, `orca.yaml` | FR-011 | PASS — o plano só cria arquivos novos no repo do plugin |
| Operar sem rede e sem ler fora da pasta do plugin | FR-012 | PASS — contrato embarcado; sincronização é passo de desenvolvimento, não do worker |
| Consultivo por padrão, nunca recusar prompt digitado | FR-003/FR-005 | PASS — `enforcement` default `advisory`; o hook só vê o que o Orca submete |
| Nível padrão nunca conta como declaração | FR-015 | PASS — default só entra no texto do indicador/contrato |
| Falha do plugin nunca bloqueia dispatch | FR-014 (ajustado em 2026-12-15) | PASS — `onError: "pass"` + `try/catch` com registro `failed`; spec reflete a limitação |
| Sem build step e sem dependências empacotadas | restrição da plataforma | PASS — TypeScript transpilado pelo Orca |

Sem violações a justificar.

## Project Structure

### Documentation (this feature)

```text
specs/001-orca-workflow-levels/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   ├── plugin-surface.md
│   └── contract-file.md
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 output (/speckit.tasks)
```

### Source Code (repository root)

```text
orca-plugin.json           # manifest format 2: trusted-worker, hook, settings, statusBar, comandos
src/
├── worker.ts              # activate(orca): registra hooks, comandos, hidrata cache, expurgo
├── settings.ts            # defaults + leitura em cache (settings.get)
├── declaration.ts          # parser/formatter de "Nível N" e marcador do contrato
├── store.ts               # schema de storage, níveis por terminal, log de dispatches, expurgo
├── report.ts              # agregação e formatação do relatório de adesão
├── contract.ts            # contrato embarcado (GERADO por scripts/sync-contract.mjs)
├── declaration.test.ts
├── store.test.ts
├── report.test.ts
├── worker.test.ts
└── contract.test.ts
contract/
└── workflow-levels.md      # cópia verificável do texto canônico (GERADO)
scripts/
├── sync-contract.mjs       # gera contract/ e src/contract.ts a partir dos arquivos canônicos
└── check-drift.mjs         # falha quando a cópia diverge do canônico
tsconfig.json               # extends ./.orca/types/tsconfig.json
README.md
.gitignore                  # ignora .orca/
.orca/                      # gerado por `orca plugin types`, não versionado
```

**Structure Decision**: projeto único (worker), layout do template `hook` do Orca (`orca plugin create --template hook`), com manifest e `src/worker.ts` na raiz do repositório — assim `orca plugin validate .` e `orca plugin dev load .` funcionam direto. O scaffold não é usado para escrever na raiz (a pasta já contém `.specify`, `.opencode`, `specs`); os arquivos são criados à mão seguindo o template e `orca plugin types .` gera `.orca/types`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| FR-014 (falha fechada em modo bloqueante) não é implementável no manifest: `onError` é único por hook e o Orca recusa duas entradas de `agent.prompt.before` (`contributes.hooks[1]: duplicate hook`) | Sem `onError` dinâmico por modo, o guarda precisa de uma escolha estática | `onError: "deny"` bloquearia dispatches em modo consultivo quando o worker falha — pior que a falha aberta; `onError: "pass"` mantém a promessa "consultivo nunca bloqueia" e o modo bloqueante decide `{ deny }` no handler. Mitigação: log + notificação a cada falha, `decision: "failed"` no log (T020) e FR-014 ajustado para "falha aberta com registro" (aprovado em 2026-12-15); issue de acompanhamento para `onError` por modo |
