# Quickstart: validar o plugin de níveis ponta a ponta

**Feature**: 001-orca-workflow-levels | **Pré-requisito**: Orca ≥ 1.4.259 (verificado em 1.4.310), Node disponível, `specify` instalado (0.15.0).

## 0. Preparar o checkout

```powershell
cd C:\Users\DevMaster\source\repos\orca-workflow-levels
orca plugin types .            # gera .orca/types (não versionado)
npx tsc -p .                   # type-check sem build
orca plugin validate . --json  # precisa sair 0
```

Esperado: `ok: true`, `needsApproval: true`, `grants.capabilities` com as cinco capabilities do contrato e `hooks: [agent.prompt.before]`.

## 1. Sincronizar o contrato e provar que não diverge

```powershell
node scripts/sync-contract.mjs
node scripts/check-drift.mjs   # sai 1 se contract/ ou src/contract.ts estiverem fora do canônico
orca plugin test .
```

Esperado: `contract.test.ts` passa; editar uma linha em `contract/workflow-levels.md` faz `check-drift` falhar apontando o trecho.

## 2. Rodar a suíte do worker

```powershell
orca plugin test . --json
```

Esperado (casos mínimos): injeção em dispatch sem nível; não duplicação quando o marcador está presente; registro da declaração do agente; `off` não injeta nem registra; `blocking` nega `orchestration`/`launch` sem nível; `blocking` aceita nível do operador; `defaultLevel` não conta como declaração; exceção no handler resulta em passagem + registro `failed`; relatório agrupa `sem workspace` e lista sessões sem evento; expurgo remove registro com mais de 30 dias.

## 3. Carregar no Orca e consentir

```powershell
orca plugin dev load . --json
# se retornar approval_required (exit 3), copie o --approve <fingerprint> impresso:
orca plugin enable local.workflow-levels --approve <fingerprint>
orca plugin logs workflow-levels
```

Esperado: plugin `running`/`idle`, sem erro de capability; `.orca/` permanece fora do Git.

## 4. Provar a injeção (US1)

1. Confirme `enforcement = advisory` em **Settings → Plugins → Workflow Levels**.
2. Dispare uma tarefa de orquestração sem citar nível.
3. `orca plugin logs workflow-levels` deve registrar `injected`.
4. No terminal do agente, o prompt recebido termina com o bloco do contrato e a exigência de declarar o nível.

Com modo `blocking` (Settings) e um dispatch de orquestração **sem** nível: o Orca recusa a submissão e mostra o motivo; nada chega ao agente.

## 5. Provar o indicador e a paleta (US2)

1. Sem declaração, a barra de status mostra `N?`.
2. Rode `workflow.nivel.2` na paleta com um agente em foco.
3. O indicador vira `N2` em até 2 s e `orca plugin logs` registra `origin: operator`.
4. `workflow.nivel.limpar` volta o indicador para `N?`.
5. `workflow.nivel.2` sem agente em foco: retorna texto pedindo para focar um terminal, sem gravar nada.

## 6. Provar o relatório (US3)

```powershell
# paleta: workflow.relatorio
```

Esperado: modo e as duas janelas (14 e 30 dias) no cabeçalho, totais de sessões/dispatches, proporção sem declaração por janela, distribuição de níveis, linha `sem workspace` (quando houver) e linha `sem evento observado` (fora do denominador). Para simular um dispatch com declaração e outro sem, basta dois dispatches de orquestração, um citando `Nível 2`.

## 7. Provar a não-regressão (FR-011)

`~/.config/opencode` **não é um repositório git** neste ambiente, então a conferência é por hash
dos dois arquivos canônicos, antes de ativar e depois de usar o plugin:

```powershell
$canon = "$env:USERPROFILE\.config\opencode"
Get-FileHash "$canon\AGENTS.md", "$canon\instructions\workflow-decision.md" | Format-Table Path, Hash
orca plugin disable workflow-levels
```

Esperado: os hashes continuam iguais aos de antes da ativação; nenhum arquivo de `~/.config/opencode`
é criado ou alterado pelo plugin (a sincronização do contrato apenas **lê** os canônicos). Com o
plugin desabilitado, dispatches voltam ao comportamento anterior.

## 8. Desinstalar

```powershell
orca plugin disable workflow-levels
orca plugin uninstall local.workflow-levels
```

Esperado: item de status bar some, comandos saem da paleta, dispatch volta ao normal; nenhum estado do plugin influencia o Orca.

## 9. Resultado da execução (2026-12-15)

| Etapa | Resultado |
|---|---|
| 0. `orca plugin types` + `orca plugin validate` | OK — `ok: true`, sem warnings (após elevar `engines.orca` para `>=1.4.259`) |
| 1. `node scripts/sync-contract.mjs` + `check-drift` | OK — 112 linhas, hash `01e96454…` |
| 2. `orca plugin test .` | OK — **30 testes, 30 passando**, 5 arquivos |
| 2b. `npx tsc -p .` | OK — sem erros |
| 3. Instalação | `plataforma-a74.workflow-levels@v0.1.0` — Git, tag, commit `1008e13`, fingerprint `ap1-49ab067b…`; aprovado e `running` |
| 4. Injeção (US1) | OK **ponta a ponta** via `orca terminal send` (ver detalhe abaixo) |
| 5. Indicador + paleta (US2) | **parcial** — commands e item de barra registrados e `saveLevel` provado no storage; atualização visual via paleta/barra exige clique na UI |
| 6. Relatório (US3) | **coberto por teste unitário** (`report.test.ts`); invocação `workflow.relatorio` exige paleta (UI) |
| 7. não-regressão | `~/.config/opencode` não é repositório git; conferir por hash dos canônicos antes/depois de usar o plugin |

### Caminho real do hook (descoberta importante)

`agent.prompt.before` **não dispara** em chat, em `agent launch --prompt` em terminal (entregue como
contexto inicial, "handed-to-terminal") nem em dispatch de orquestração (entregue como **mailbox** que
o agente puxa com `orca orchestration check`). Ele **dispara** quando um prompt é submetido a um
agente em terminal por `orca terminal send`. Reproduzido em produção:

```powershell
orca agent launch --agent opencode2 --surface terminal --json       # pegar o handle
orca terminal send --terminal <handle> --text "tarefa sem nível" --enter   # → injected
orca terminal send --terminal <handle> --text "Nível 2 — confirme" --enter # → pass, declared 2
```

`storage.json` do plugin passou a conter `dispatch.log` com `[injected(declared:null), pass(declared:2)]`
e `level:<terminal>` = `{level:2, origin:"agent"}`. O texto do contrato apareceu anexado no prompt do
agente no terminal.

**Consequência de design**: o modo `blocking` atua nos `inputKind` `orchestration`/`launch`, mas no CLI
atual o dispatch de orquestração segue por mailbox (o agente puxa o brief) e não gera esse `inputKind`.
O caminho de submissão direta que dispara o hook observado foi `driving` (`terminal send`). Isso limita
a superfície prática do bloqueio de orquestração via CLI; revalidar a hipótese quando o Orca entregar
dispatch por submissão direta (orchestration nativo em outra versão).

### Pendências

- Cenários 5 e 6 dependem de **UI** (clique na barra `N?`/na paleta). Cobertura por teste unitário
  concluída; a prova visual fica para quando você operar a UI.
