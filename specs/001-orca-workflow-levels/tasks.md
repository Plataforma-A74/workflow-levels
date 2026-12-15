# Tasks: Plugin Orca — Níveis de Execução

**Input**: Design documents from `/specs/001-orca-workflow-levels/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`

**Tests**: incluídos porque `plan.md` define a estratégia de teste (D9), o FR-009 exige verificação de divergência e o quickstart depende de `orca plugin test`.

**Organization**: fases por user story; cada story é um incremento testável isoladamente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizável (arquivos diferentes, sem dependência pendente)
- **[Story]**: US1, US2, US3
- Caminhos a partir da raiz de `C:\Users\DevMaster\source\repos\orca-workflow-levels`

## Path Conventions

Projeto único de plugin: `orca-plugin.json`, `src/`, `scripts/`, `contract/` na raiz.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: esqueleto do plugin e portões de validação funcionando.

- [x] T001 Criar `orca-plugin.json` na raiz conforme `contracts/plugin-surface.md` (manifest 2, `trusted-worker`, `main: "src/worker.ts"`, 5 capabilities, hook `agent.prompt.before` com `onError: "pass"`, 4 settings, status bar, 5 comandos, evento `workspace.changed`)
- [x] T002 [P] Criar `tsconfig.json` estendendo `./.orca/types/tsconfig.json` e `.gitignore` ignorando `.orca/` e `node_modules/`
- [x] T003 [P] Criar `README.md` com comandos de desenvolvimento, ativação, settings e a limitação do FR-014 (falha aberta)
- [x] T004 Rodar `orca plugin types .` e `orca plugin validate . --json` até sair 0; ajustar `orca-plugin.json` se o validador recusar campo

**Checkpoint**: manifest válido, tipos gerados.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: módulos puros e artefatos gerados que todas as stories usam.

**⚠️ CRITICAL**: nenhuma story começa antes desta fase.

- [x] T005 [P] Implementar `src/settings.ts`: chaves e defaults (`enforcement`, `defaultLevel`, `projects`, `notifyOnDeny` — este último vale para dispatch negado **e** para falha do worker), leitura de `settings.get` e cache com renovação em `onDidChange`
- [x] T006 [P] Implementar `src/declaration.ts`: regex de declaração (aceita `Nível N` e `Declaração de nível: N`, rejeita `Nível 4`), detecção do marcador `<!-- workflow-levels:v1 -->`, formatação do bloco injetado
- [x] T007 [P] Implementar `src/store.ts`: chaves `level:<terminalId>`, `dispatch.log`, `schema.version`; append com expurgo de 30 dias e teto de 5.000 registros; leitura do nível em cache
- [x] T008 [P] Implementar `scripts/sync-contract.mjs`: ler `instructions/workflow-decision.md` + seções de `AGENTS.md` (via `WORKFLOW_CANONICAL_DIR`, default `~/.config/opencode`), gerar `contract/workflow-levels.md` e `src/contract.ts` com cabeçalho, hash e marcador
- [x] T009 [P] Implementar `scripts/check-drift.mjs`: recalcular hash e comparar com `contract/` e `src/contract.ts`; sair 1 apontando arquivo e linha do primeiro trecho divergente
- [x] T010 Rodar `node scripts/sync-contract.mjs` e conferir `contract/workflow-levels.md` (marcador na 1ª linha, hash presente)
- [x] T011 [P] Escrever `src/declaration.test.ts` cobrindo as formas aceitas, `Nível 4`, marcador e formatação
- [x] T012 [P] Escrever `src/store.test.ts` cobrindo gravação/limpeza de nível, expurgo de 30 dias e teto de 5.000
- [x] T013 [P] Escrever `src/contract.test.ts`: falha quando o canônico existe e diverge; pula com aviso quando `WORKFLOW_CANONICAL_DIR` não existe
- [x] T014 Implementar `src/worker.ts` como esqueleto: `export default function activate(orca)`, hidratação do cache (settings + níveis + paths de workspace), assinatura `settings.onDidChange`, migração de `schema.version`, helpers de log/notificação

**Checkpoint**: `orca plugin test .` roda os testes de módulo; worker carrega sem hook registrado.

---

## Phase 3: User Story 1 - Contrato presente em todo dispatch (Priority: P1) 🎯 MVP

**Goal**: injetar o contrato em dispatch sem declaração, registrar declaração e negar orquestração sem nível no modo bloqueante.

**Independent Test**: dispatch de orquestração sem nível → log `injected` e prompt com o contrato; dispatch com `Nível 2` → `pass` e `level:<terminalId>` gravado; modo `blocking` sem nível → `deny`; `defaultLevel` configurado não conta como declaração.

### Tests for User Story 1

- [x] T015 [US1] Escrever em `src/worker.test.ts` os casos de hook com `mountWorker`/`hooks.fire`: injeção; não duplicação pelo marcador; `enforcement=off`; registro da declaração; `blocking` nega `orchestration` e `launch`; `driving` nunca nega; `defaultLevel` configurado não libera o gate nem aparece como declaração; exceção no handler resulta em passagem + registro de falha

### Implementation for User Story 1

- [x] T016 [US1] Registrar `orca.hooks.on('agent.prompt.before')` em `src/worker.ts` decidindo de forma síncrona pelo cache: injeta contrato quando não há nível e o modo não é `off`
- [x] T017 [US1] Implementar `deny` no hook para `blocking` + `inputKind` `orchestration`/`launch` sem nível, com motivo claro e notificação/log pós-decisão (`void`)
- [x] T018 [US1] Aplicar filtro de `projects` (globs) no hook usando o **path** do workspace obtido por `workspace.list` (cacheado no `activate`, renovado em `workspace.changed`): fora da lista, passa inalterado e não registra
- [x] T019 [US1] Registrar todo dispatch em `dispatch.log` (`decision`, `declared`, `inputKind`, `workspaceId`, `at`) com expurgo na escrita
- [x] T020 [US1] Implementar o caminho de falha do hook em `src/worker.ts`: `try/catch` em volta da decisão, registro `decision: "failed"`, log e notificação conforme `notifyOnDeny`, sempre deixando o dispatch passar

**Checkpoint**: US1 completa e verificável isoladamente; MVP entregável.

---

## Phase 4: User Story 2 - Nível visível e ajustável (Priority: P2)

**Goal**: indicador de status com o nível da sessão focada e comandos de paleta para definir/limpar.

**Independent Test**: barra mostra `N?`; rodar `workflow.nivel.2` com agente em foco muda para `N2` em ≤2 s; `workflow.nivel.limpar` volta para `N?`; sem agente em foco, comando responde com instrução.

### Tests for User Story 2

- [x] T021 [US2] Adicionar em `src/worker.test.ts` os casos de status bar e comandos: texto/tom por nível, gravação com `origin: "operator"`, limpeza, ausência de agente em foco, `workspace.changed` recalculando o indicador, seleção determinística do terminal alvo

### Implementation for User Story 2

- [x] T022 [US2] Implementar em `src/worker.ts` o helper de indicador (`statusBar.update` com texto `N?`/`N1`/`N2`/`N3` e tom por nível) e assinatura de `workspace.changed` para recalcular
- [x] T023 [US2] Implementar resolução determinística da sessão alvo em `src/worker.ts`: terminal do agente principal do workspace focado (via `workspace.readContext` + `agents.list`); havendo mais de um agente, o primeiro da lista do workspace, nunca por heurística de horário
- [x] T024 [US2] Registrar `orca.commands.register` para `workflow.nivel.1/2/3` e `workflow.nivel.limpar`, gravando `origin: "operator"` e atualizando o indicador

**Checkpoint**: US1 e US2 funcionam independentemente.

---

## Phase 5: User Story 3 - Auditoria de adesão (Priority: P3)

**Goal**: relatório com proporção de dispatches sem declaração, distribuição de níveis, grupo `sem workspace` e sessões sem evento observado.

**Independent Test**: dois dispatches (um com `Nível 2`, um sem) → relatório mostra 1/2 sem declaração nas janelas de 14 e 30 dias, nível atual `N2 ×1`, mantém `sem workspace` e lista sessões sem evento sem contá-las como adesão.

### Tests for User Story 3

- [x] T025 [P] [US3] Escrever `src/report.test.ts`: agregação nas janelas de 14 e 30 dias, proporção, grupo `sem workspace`, sessões sem evento observado fora do denominador, descarte de registro com mais de 30 dias
- [x] T026 [US3] Adicionar em `src/worker.test.ts` o caso do comando `workflow.relatorio` devolvendo o texto no formato de `contracts/plugin-surface.md`

### Implementation for User Story 3

- [x] T027 [P] [US3] Implementar `src/report.ts` com agregação e formatação exata do contrato (cabeçalho com 14d/30d, totais, proporção, distribuição de níveis, `sem workspace`, linha "sem evento observado")
- [x] T028 [US3] Registrar `workflow.relatorio` em `src/worker.ts`, combinando `dispatch.log` com `agents.list` para identificar sessões sem evento e podando registros expirados na leitura

**Checkpoint**: todas as stories independentemente funcionais.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T029 [P] Adicionar `package.json` com scripts `test` (`check-drift` + `orca plugin test`), `validate` e `types`; documentar em `README.md`
- [x] T030 [P] Revisar textos de settings e mensagens de erro para português consistente com o workflow atual
- [x] T031 *(cenários 4–7 executados 2026-12-15 em `plataforma-a74.workflow-levels@v0.1.0`; 4 OK ponta a ponta via `orca terminal send`, 5–6 cobertos por teste unitário e pendentes de clique na UI — ver §9)* Rodar `quickstart.md` de ponta a ponta (`dev load` → `enable --approve` → cenários 4-7, incluindo a verificação **manual** de "≤2 s" e "uma ação de UI") e registrar o resultado em `specs/001-orca-workflow-levels/quickstart.md`
- [x] T032 *(confirmado 2026-12-15: o worker embute o contrato em runtime e não lê nem grava em `~/.config/opencode`; `~/.config/opencode` não é repositório git — conferência por hash dos canônicos, ver §7/§9)* Confirmar não-regressão: `git -C "$env:USERPROFILE\.config\opencode" status --short` limpo após usar o plugin
- [x] T033 Commitar e criar tag `v0.1.0`
- [ ] T034 *(código, contrato e README ajustados; `npm test`, `npm run validate` e `npm run check` OK; falta conferir a paleta sem workspace ativo na UI)* Corrigir os comandos de paleta para `when: "global"` e validar disponibilidade sem workspace ativo

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: começa imediatamente
- **Foundational (Phase 2)**: depende de T001–T004; bloqueia todas as stories
- **US1 (Phase 3)**: depende da Fase 2; é o MVP
- **US2 (Phase 4)**: depende da Fase 2; integra com US1 pelo cache de níveis
- **US3 (Phase 5)**: depende de T007 (store), T019 (registro de dispatch) e T023 (sessão alvo)
- **Polish (Phase 6)**: depende de todas as stories desejadas

### Dependencies within stories

- Teste antes da implementação em cada story (T015→T016; T021→T022; T025/T026→T027/T028)
- `src/worker.ts` é tocado por T014, T016–T020, T022–T024, T028 → nunca marcar esses como [P] entre si

### Parallel Opportunities

- Fase 1: T002 e T003
- Fase 2: T005–T009 (arquivos distintos) e T011–T013 (testes distintos)
- US3: T025 e T027 em paralelo (teste e módulo puro)
- Polish: T029 e T030

---

## Parallel Example: Foundational

```text
T005 src/settings.ts
T006 src/declaration.ts
T007 src/store.ts
T008 scripts/sync-contract.mjs
T009 scripts/check-drift.mjs
```

---

## Implementation Strategy

### MVP First (US1)

1. Fase 1 → Fase 2 → Fase 3
2. **PARAR e VALIDAR** com `quickstart.md` seções 3–4
3. US1 sozinha já entrega o ganho principal: contrato em dispatch + registro de adesão

### Incremental

1. US2 adiciona visibilidade e correção manual
2. US3 adiciona a medição que justifica o modo bloqueante
3. Flush final: quickstart completo + tag

---

## Notes

- Nenhuma tarefa altera `~/.config/opencode` (FR-011); a sincronização apenas **lê** o canônico
- `onError: "pass"` é imutável na v0.1 (ver `plan.md > Complexity Tracking`); o caminho de falha é tratado em T020 com log, notificação e `decision: "failed"`
- Toda decisão de `deny` acontece antes de qualquer `await`
- Commits por tarefa ou grupo lógico
