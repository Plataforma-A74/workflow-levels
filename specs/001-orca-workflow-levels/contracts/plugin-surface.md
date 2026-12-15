# Contrato: superfície do plugin

**Feature**: 001-orca-workflow-levels | **Versão do contrato**: 0.1.0

Superfície observável pelo Orca e pelo operador. Qualquer mudança aqui é mudança de contrato.

## 1. Manifest (`orca-plugin.json`)

Campos obrigatórios, com os valores exatos da v0.1:

| Campo | Valor |
|---|---|
| `manifestVersion` | `2` |
| `execution` | `"trusted-worker"` |
| `id` | `"workflow-levels"` |
| `engines.orca` | `">=1.4.259"` |
| `main` | `"src/worker.ts"` |
| `pluginApi` | `1` |

`capabilities`: `settings:own`, `storage:own`, `workspace:read`, `agent:read`, `notifications:show` — e nenhuma outra. Sem `terminal:send`, sem `secrets:own`. `workspace:read` cobre `workspace.readContext` (sessão em foco) e `workspace.list` (path para o filtro de `projects`).

`contributes`:
- `hooks`: exatamente uma entrada, `{ "event": "agent.prompt.before", "onError": "pass" }`.
- `settings`: `enforcement` (enum `off|advisory|blocking`, default `advisory`), `defaultLevel` (integer 1–3, default `1`), `projects` (string multilinha, default vazio), `notifyOnDeny` (boolean, default `true` — vale para dispatch negado e para falha do worker).
- `statusBarItems`: exatamente `{ "id": "level", "text": "N?", "tone": "neutral", "command": "workflow.relatorio" }`.
- `commands`: `workflow.nivel.1`, `workflow.nivel.2`, `workflow.nivel.3`, `workflow.nivel.limpar`, `workflow.relatorio` — todos `when: "global"`, para permanecerem visíveis na paleta mesmo sem workspace ativo.
- `events`: `{ "on": "workspace.changed" }` (workspace/terminais em foco) e `{ "on": "agent.status.changed" }` (mantém o mapa terminal→workspace e o indicador atualizados sem polling).

Sem `panels`, `customEditors`, `mcpServers`, `keybindings` na v0.1.

## 2. Comportamento do hook `agent.prompt.before`

Entrada: `{ agent: string | null, terminalId: string, prompt: string, inputKind: "driving" | "orchestration" | "launch" }`.

| Condição | Resultado | Registro |
|---|---|---|
| `enforcement = off` | passa inalterado | nenhum |
| projeto fora de `projects` (lista não vazia) | passa inalterado | nenhum |
| terminal sem workspace conhecido e `projects` não vazio | passa inalterado (log único por terminal) | nenhum |
| prompt já contém o marcador `<!-- workflow-levels:v1 -->` | passa inalterado | `decision: "pass"`, `declared` quando houver |
| prompt sem nível e sem declaração vigente na sessão, qualquer modo exceto `blocking` | `next({ prompt: prompt + "\n\n" + contrato })` | `decision: "injected"` |
| prompt sem nível, mas declaração vigente na sessão (agente ou operador) | injeta o contrato e passa | `decision: "injected"`, `declared` = nível vigente |
| prompt sem nível e sem declaração vigente, `blocking`, `inputKind` `orchestration` ou `launch` | `{ deny: <motivo> }` | `decision: "denied"` |
| prompt sem nível e sem declaração vigente, `blocking`, `inputKind` `driving` | injeta o contrato | `decision: "injected"` |
| prompt com nível `1|2|3` (regex de declaração) | passa e grava `level:<terminalId>` com `origin: "agent"` | `decision: "pass"` |

O handler decide **sem `await`** antes do retorno; dados vêm do cache hidratado no `activate`.

## 3. Comandos de paleta

| Comando | Efeito | Falha |
|---|---|---|
| `workflow.nivel.1/2/3` | grava nível na sessão do agente em foco, `origin: "operator"` | sem agente em foco: texto pedindo foco em um terminal |
| `workflow.nivel.limpar` | remove o nível da sessão em foco | sem agente em foco: texto pedindo foco em um terminal |
| `workflow.relatorio` | imprime o relatório agregado dos últimos 30 dias, sem depender de agente em foco | falha ao consultar dados: mensagem de erro do worker |

Todos respondem com texto (o Orca exibe o retorno de `commands.register`).

## 4. Indicador de status

- Texto: `N?` (sem declaração), `N1`, `N2`, `N3`.
- `tone`: `neutral` para `N?`, `accent` para `N1`, `warning` para `N2`, `danger` para `N3`.
- Atualizado na declaração, na limpeza, em `workspace.changed` e em `agent.status.changed`; reflete o workspace focado.

## 5. Chaves de storage (observáveis por upgrade/migração)

| Chave | Forma |
|---|---|
| `level:<terminalId>` | `{ level: 1|2|3, origin: "agent"|"operator", at: number, workspaceId?: string }` |
| `dispatch.log` | `Array<{ at, terminalId, workspaceId?, inputKind, declared, decision }>` (≤ 5.000; 30 dias) |
| `schema.version` | `1` — permite migração sem adivinhação |

## 6. Formato do relatório

```text
Adesão — 14 e 30 dias (modo consultivo)
Sessões observadas: 12 | Dispatches: 143 (30d) · 61 (14d)
Sem declaração: 31 (21,7%) em 30d · 9 (14,8%) em 14d — 22 injetados, 0 negados
Nível atual: N1 ×5, N2 ×4, N3 ×2, não declarado ×1
Sem workspace: 3 dispatches
Sem evento observado: 2 sessões (fora do denominador)
```

Linhas obrigatórias: janelas (14/30) e modo, totais por janela, proporção sem declaração por janela, distribuição de níveis, grupo `sem workspace`, linha de sessões sem evento observado.

## 7. Caminho de falha

| Condição | Resultado | Registro |
|---|---|---|
| exceção/timeout dentro do handler | dispatch passa (falha aberta — D2) | `decision: "failed"` |
| falha com `notifyOnDeny: true` | notificação de desktop além do log | idem |

A falha nunca muda o modo nem grava nível; ela aparece no relatório apenas como contagem de falhas, fora do cálculo de adesão.
