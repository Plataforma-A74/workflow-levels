# Research: Plugin Orca — Níveis de Execução

**Feature**: 001-orca-workflow-levels | **Date**: 2026-12-15

Todas as decisões abaixo foram verificadas contra o Orca 1.4.310 instalado (`orca --version`), a skill `orca-plugin-authoring` e o scaffold real de `orca plugin create --template hook`.

## D1. Ponto de interceptação

**Decision**: usar somente o hook `agent.prompt.before`.

**Rationale**: é o único ponto que o Orca **aguarda** e que cobre lançamento, dispatch de orquestração, prompt de issue/tarefa e `orca terminal send`, independentemente do harness do agente (FR-013). O evento traz `{ agent, terminalId, prompt, inputKind }` e `next` pode trocar `prompt`; `{ deny }` interrompe.

**Alternatives considered**:
- `agent.tool.before`: só o Claude Code espera a resposta; os demais apenas reportam — não serve como gate universal.
- `terminal.send`: a documentação é explícita que prompts que o Orca submete a agentes passam por `agent.prompt.before`, não por este hook; usar os dois arriscaria dupla injeção.
- `agent.launch.before`: útil para `env`/comando, mas não carrega o prompt; ficaria sem o texto do contrato.

## D2. Falha do worker (FR-014)

**Decision**: `onError: "pass"` na única entrada de hook; o `{ deny }` do modo bloqueante é decidido no handler, com log + notificação em toda falha.

**Rationale**: verificado por execução — o manifest com duas entradas `agent.prompt.before` é recusado (`contributes.hooks[1]: duplicate hook: terminal.send`). Como `onError` é estático por entrada, não existe fail-closed condicionado ao modo. `deny` estático quebraria o modo consultivo (promessa de FR-003/FR-005).

**Alternatives considered**: worker separado só para o modo bloqueante (dois plugins, dois consentimentos — custo desproporcional para v0.1); `deny` estático (inaceitável no default consultivo).

**Follow-up**: registrar a limitação no README e abrir item para `onError` por modo no Orca. FR-014 foi ajustado (2026-12-15) para "falha aberta em todos os modos, com registro e notificação", de modo que spec e plano não se contradigam.

## D3. Fonte de verdade do contrato

**Decision**: `scripts/sync-contract.mjs` gera `contract/workflow-levels.md` e `src/contract.ts` a partir de `instructions/workflow-decision.md` + as seções de cartão/encerramento de `AGENTS.md`; o cabeçalho do arquivo gerado traz origem, data e hash; `src/contract.test.ts` (rodado por `orca plugin test`) falha se a cópia divergir do canônico.

**Rationale**: o worker não pode ler fora da própria pasta nem acessar a rede (FR-012), então a cópia é obrigatória; gerar + verificar elimina a divergência que o FR-009 proíbe. O arquivo canônico continua sendo o que o operador edita hoje (FR-011).

**Alternatives considered**: mover o texto para dentro do plugin (quebraria FR-011); ler o arquivo canônico em runtime (proibido pela plataforma); duplicar manualmente (deriva silenciosa).

## D4. Cache de estado no hook

**Decision**: hidratar `settings` + mapa de níveis no `activate`, manter em memória e renovar em `settings.onDidChange`/após cada escrita; o hook decide de forma síncrona com o cache.

**Rationale**: a doc alerta que um `await` antes de retornar pode estourar os 2 s e transformar um `deny` em passagem. Cache síncrono mantém a decisão abaixo de 50 ms e determinística.

**Alternatives considered**: consultar `settings.get`/`storage.get` a cada dispatch (latência e risco de timeout); cache só de settings (o nível muda com frequência e precisa estar no cache).

## D5. Declaração do operador e nível padrão

**Decision**: nível por `terminalId` em `storage`, com `origin: agent | operator`; declaração do operador persiste até `workflow.nivel.limpar` e satisfaz o gate; `defaultLevel` só aparece no texto injetado e no indicador, nunca em `level:*`.

**Rationale**: decisões Q2 e Q3 do `clarify`; separar as chaves garante que o default não vaze para a contagem de adesão (FR-015).

## D6. Relatório

**Decision**: comando de paleta `workflow.relatorio` devolve texto formatado (o retorno de `commands.register` é exibido pelo Orca); agrega por sessão nas janelas de **14 e 30 dias** (o comando não recebe argumento, então as duas janelas saem no mesmo texto); sessões sem workspace entram como `sem workspace`; sessões conhecidas por `agents.list` que não têm nenhum evento de dispatch na janela aparecem como "sem evento observado", fora do denominador de adesão; linhas expiradas são podadas na leitura e na escrita.

**Rationale**: painel está fora de escopo na v0.1 (spec, Out of Scope); texto resolve SC-002 em um comando. Retenção de 30 dias conforme Q1.

**Alternatives considered**: painel de sidebar (escopo maior, exige `sandboxed-ui`); exportar CSV (sem necessidade comprovada).

## D7. Indicador de status

**Decision**: um `statusBarItems` com `id: level`, texto `N?`/`N1`/`N2`/`N3`, `command: workflow.relatorio`; worker atualiza com `statusBar.update` na declaração, no limpeza e ao receber `workspace.changed`.

**Rationale**: com `main` + status bar o worker fica residente, então o indicador acompanha o foco sem polling. O item é único no host, por isso o texto reflete o terminal do workspace focado.

**Alternatives considered**: um item por workspace (o manifest não permite itens dinâmicos); painel (fora de escopo).

## D8. Identificação da sessão nos comandos de paleta

**Decision**: os comandos operam sobre o **agente em foco**: `workspace.readContext` + `agents.list`, escolhendo o terminal do agente principal do workspace focado; havendo mais de um agente, o **primeiro da lista** do workspace (ordem determinística, nunca heurística de horário); sem agente em foco, o comando responde com instrução em vez de silenciosamente não fazer nada.

**Rationale**: `commands.register` não recebe terminal; `agents.list` (capability `agent:read`) é a única fonte com `terminalId` + workspace. Falhar com mensagem explícita evita gravar nível na sessão errada. O **path** do workspace — necessário ao filtro de `projects` (FR-010) — vem de `workspace.list` (capability `workspace:read`), cacheado no `activate` e renovado em `workspace.changed`; `workspace.readContext` só devolve id/branch/nome/terminais e por isso não serve para o filtro.

## D9. Estratégia de teste

**Decision**: `orca plugin test` com `mountWorker` + `mockHost`; casos unitários por módulo (`declaration`, `store`, `report`) e de integração no worker (hook e comandos); `orca plugin validate --json` e `npx tsc -p .` como portões; `scripts/check-drift.mjs` no `npm test` local.

**Rationale**: `mountWorker` chama o `activate` real com as capabilities do manifest; `hooks.fire` devolve `{ kind: 'continue' | 'deny' }`, exatamente o que o FR-004 precisa verificar. `contract.test.ts` pula com aviso quando o diretório canônico não existe (CI), mas falha quando existe e diverge.

## D10. Distribuição e ativação

**Decision**: repositório próprio, publisher derivado do owner (`local` para pasta); desenvolvimento por `orca plugin dev load .` + `dev watch`, ativação por `enable --approve <fingerprint>`; sem catálogo na v0.1.

**Rationale**: `enable` exige consentimento explícito por execução `trusted-worker`; catálogo é publicação pública, fora do escopo aprovado.
