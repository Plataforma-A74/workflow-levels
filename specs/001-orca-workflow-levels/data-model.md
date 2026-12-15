# Data Model: Plugin Orca — Níveis de Execução

**Feature**: 001-orca-workflow-levels | **Date**: 2026-12-15

Tudo vive no store privado do plugin (`storage:own`, JSON por chave) e em `settings:own`. Não há banco.

## Declaração (nível corrente da sessão)

Armazenada em `storage` com a chave `level:<terminalId>`.

| Campo | Tipo | Regra |
|---|---|---|
| `level` | `1 \| 2 \| 3` | único valor aceito; qualquer outro texto é tratado como não declarado |
| `origin` | `"agent" \| "operator"` | define se libera o gate (ambos liberam) e como o relatório classifica |
| `at` | `number` (epoch ms) | momento da declaração; usado no relatório e no expurgo |
| `workspaceId` | `string?` | ausente quando o Orca não informa; relatório agrupa como `sem workspace` |
| `terminalId` | derivado da chave | identidade da sessão |

**Ciclo de vida**: `não declarado → declarado (agent) → declarado (operator sobrescreve) → limpo`. Declarar de novo sobrescreve `level`, `origin` e `at`. Limpar remove a chave. O nível corrente **não expira** (FR-002).

**Invariantes**:
- `defaultLevel` nunca cria registro em `level:*` (FR-015).
- Declaração `operator` vale para o gate até ser limpa (Q2).
- Não há nível para mais de uma sessão na mesma chave; a chave é o `terminalId`.

## Evento de dispatch

Armazenado em `storage` sob `dispatch.log`, como array JSON; podado para 30 dias na escrita e na leitura.

| Campo | Tipo | Regra |
|---|---|---|
| `at` | `number` (epoch ms) | decide expurgo; retenção 30 dias |
| `terminalId` | `string` | vem do evento do hook |
| `workspaceId` | `string?` | ausente → agrupado como `sem workspace`, mantido na contagem (Q4) |
| `inputKind` | `"driving" \| "orchestration" \| "launch"` | define o que pode ser negado |
| `declared` | `1 \| 2 \| 3 \| null` | nível presente no prompt no momento do dispatch |
| `decision` | `"pass" \| "injected" \| "denied" \| "failed"` | resultado aplicado (`failed` = exceção tratada, dispatch passou) |

Só existem registros de dispatches que o plugin **observou**. Sessões que o plugin nunca vê (host SSH/WSL, terminal fora do hook) não geram registro; o relatório as identifica por `agents.list` como "sem evento observado".

**Limite de segurança**: se a lista passar de 5.000 registros, os mais antigos são descartados mesmo dentro da janela (proteção de tamanho do store).

## Configuração (`settings`)

| Chave | Tipo | Default | Efeito |
|---|---|---|---|
| `enforcement` | `"off" \| "advisory" \| "blocking"` | `advisory` | desligado = não injeta nem registra; bloqueante = nega orquestração/lançamento sem nível |
| `defaultLevel` | `1 \| 2 \| 3` | `1` | apenas exibido no contrato injetado e no indicador; nunca conta como declaração |
| `projects` | `string` (globs multilinha) | vazio | vazio = todos os projetos; casa com o path do workspace |
| `notifyOnDeny` | `boolean` | `true` | notificação de desktop quando um dispatch é negado ou o worker falha |

## Contrato (artefato gerado)

`contract/workflow-levels.md` + constante embarcada `src/contract.ts`.

| Campo (cabeçalho) | Regra |
|---|---|
| `sources` | caminhos canônicos (`instructions/workflow-decision.md`, `AGENTS.md`) |
| `generatedAt` | data ISO da geração |
| `hash` | SHA-256 do corpo, recalculado por `scripts/check-drift.mjs` |
| marcador | `<!-- workflow-levels:v1 -->` no início, usado para não reinjetar contrato em retry |

## Relatório (visão derivada, não persistida)

| Campo | Origem |
|---|---|
| sessões observadas | `dispatch.log` nas janelas de 14 e 30 dias |
| nível atual e origem | `level:*` |
| dispatches sem declaração | contagem por `decision`/`declared` |
| grupo `sem workspace` | eventos com `workspaceId` ausente |
| sem evento observado | terminais de agente em `agents.list` sem nenhum registro de dispatch na janela; fora do denominador |

**Glossário**: "sessão" neste documento significa o terminal de um agente, identificado por `terminalId`; é a chave de `level:*` e do log de dispatches.

## Transições de estado do gate

```text
modo=off          → sempre passa, nada registrado
modo=advisory     → sem declaração no prompt: injeta contrato e passa
                  → com declaração no prompt: passa, grava como agente
                  → declaração vigente na sessão: injeta e passa (declared = vigente)
modo=blocking     → sem declaração (nem no prompt nem vigente) + inputKind=orchestration|launch: DENY
                  → sem declaração no prompt mas com declaração vigente: injeta e passa
                  → sem declaração + inputKind=driving: injeta e passa
                  → com declaração no prompt: passa e grava como agente
                  → falha do worker: passa + log/notificação (D2)
```
