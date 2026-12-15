# Quickstart: validar o plugin de níveis ponta a ponta

**Feature**: 001-orca-workflow-levels | **Pré-requisitos**: Orca ≥ 1.4.259 e Node.js disponíveis.

## 0. Preparar o checkout

Abra um terminal na raiz do checkout do plugin e execute:

```powershell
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
2. Inicie um agente em terminal e anote o handle retornado:

   ```powershell
   orca agent launch --agent <agent> --surface terminal --json
   ```

3. Envie um prompt sem nível pelo terminal do agente:

   ```powershell
   orca terminal send --terminal <handle> --text "tarefa sem nível" --enter
   ```

4. `orca plugin logs workflow-levels` deve registrar `injected`; confirme no prompt recebido que o bloco do contrato foi anexado.
5. Envie outro prompt com uma declaração, por exemplo `Nível 2`, e confirme o registro da declaração.

**Limitação do modo bloqueante:** o hook só nega `inputKind` `orchestration` ou `launch` quando não há declaração de nível. No CLI observado, a orquestração usa mailbox e não aciona o hook; `orca terminal send` é `driving` e não é negado. Portanto, esse caminho de envio direto não comprova bloqueio de orquestração.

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

Para conferir que o plugin não alterou os arquivos canônicos, compare os hashes antes e depois de
usar o plugin:

```powershell
$canon = Join-Path $HOME ".config\opencode"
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
