# Workflow Levels — plugin Orca

Injeta o contrato de níveis de execução (1/2/3) nos dispatches que o Orca submete a agentes,
registra a declaração por sessão, mostra o nível na barra de status e audita a adesão.

O texto normativo **não nasce aqui**: ele é copiado de `~/.config/opencode/instructions/workflow-decision.md`
e das seções de cartões/encerramento de `~/.config/opencode/AGENTS.md` (ver `contract/workflow-levels.md`).
Editar o canônico e rodar `node scripts/sync-contract.mjs` é o único caminho de atualização.

## O que ele faz

| Momento | Comportamento |
|---|---|
| Dispatch sem declaração (consultivo) | Anexa o contrato ao prompt e registra `injected` |
| Dispatch sem declaração (bloqueante, orquestração/lançamento) | Recusa o dispatch (`deny`) e notifica, se configurado |
| Dispatch sem declaração (bloqueante, condução) | Anexa o contrato e segue — prompt digitado nunca é recusado |
| Prompt com `Nível 1/2/3` | Registra a declaração do agente na sessão |
| Prompt já com o marcador do contrato | Passa sem reinjetar |
| Projeto fora da restrição | Passa inalterado, sem registro |

O hook decide **sem `await`** (cache hidratado no `activate`), porque o Orca limita cada plugin a 2 s.

## Modos

`Settings → Plugins → Workflow Levels → Modo de operação`

- **Consultivo** (padrão): injeta o contrato, nunca recusa.
- **Bloqueante**: recusa orquestração/lançamento sem declaração vigente.
- **Desligado**: não injeta, não registra, não mostra nível novo.

O **nível padrão** é só sugestão: aparece no texto injetado e no tooltip do indicador, e nunca conta
como declaração nem libera o bloqueio.

## Comandos de paleta

- `Workflow: definir nível 1/2/3 nesta sessão` — grava `origin: operator` na sessão do agente em foco.
- `Workflow: limpar nível desta sessão` — remove o nível.
- `Workflow: relatório de adesão` — texto com janelas de 14 e 30 dias, proporção sem declaração,
  distribuição de níveis, dispatches sem workspace e sessões sem evento observado.

Os comandos ficam disponíveis globalmente na paleta, mesmo sem workspace ativo. Definir ou limpar
um nível exige um agente em foco; sem ele, o comando pede para focar um terminal em vez de gravar
na sessão errada. O relatório pode ser consultado sem agente em foco.

## Indicador

`N?` (sem declaração) · `N1` azul · `N2` âmbar · `N3` vermelho. Reflete o agente do workspace em foco.

## Restrição por projeto

`projects` aceita um glob por linha (`C:/repos/AnaliseAI`, `C:/repos/**`, `**/cliente-*`).
Vazio atende todos. Com restrição preenchida:

- o path do workspace vem de `workspace.list` + `terminal.list` (mapa terminal→workspace);
- terminal que não pertence a nenhum workspace conhecido **não é atendido** e gera um log único
  por terminal. O mapa é renovado em `workspace.changed` e `agent.status.changed`, então o caso
  tende a se autocorrigir no próximo evento.

## Retenção

`dispatch.log` guarda 30 dias (expurgo automático na leitura e na escrita) com teto de 5.000
registros. O nível corrente da sessão não expira; só sai com `workflow.nivel.limpar` ou com outra
declaração.

## Limitação conhecida (FR-014)

O manifest do Orca aceita **um** `onError` por hook e recusa duas entradas de `agent.prompt.before`.
Por isso a falha do worker é sempre **aberta** (`onError: "pass"`), inclusive no modo bloqueante: o
dispatch segue, a falha é registrada como `failed` e notificada conforme `notifyOnDeny`. A decisão
de recusar continua sendo do handler, que decide antes de qualquer `await`.

## Desenvolvimento

```powershell
npm install                 # apenas typescript (devDependency; runtime não tem dependências)
orca plugin types .         # gera .orca/types (não versionado)
npm run check               # tsc -p .
npm run validate            # orca plugin validate . --json
npm run sync:contract       # regera contrato + src/contract.ts a partir do canônico
npm test                    # check-drift + orca plugin test .
```

`scripts/check-drift.mjs` sai com código 1 e aponta a primeira linha divergente quando a cópia não
coincide com o canônico. Sem canônico no ambiente (CI), ele avisa e não falha.

## Instalação por outros usuários

Publicado em `github.com/Plataforma-A74/workflow-levels` (tópico `orca-plugin`, listado em
<https://orca.dev/plugins/plataforma-a74/workflow-levels>). O publisher é derivado do dono do
repositório, então a chave instalada é `plataforma-a74.workflow-levels`.

```powershell
orca plugin install Plataforma-A74/workflow-levels          # tag vX.Y.Z mais nova, fixada no commit
orca plugin install Plataforma-A74/workflow-levels@v0.1.0   # versão fixa
orca plugin install git@github.com:Plataforma-A74/workflow-levels.git --ref v0.1.0  # clone privado
orca plugin install C:\caminho\para\workflow-levels         # pasta (ou --environment para host remoto)
```

A primeira execução responde `approval_required` (exit `3`): o `trusted-worker` só roda com
consentimento explícito, e o comando de reexecução com `--approve ap1-…` vem na própria mensagem.
O fingerprint é amarrado a plugin, versão, arquivos e acessos — qualquer mudança de código pede
nova aprovação.

**Requisitos do usuário:** Orca ≥ 1.4.259 (por `terminal.list`), plugins ligados no host, e agentes
lançados pelo próprio Orca (o hook só vê prompts que o Orca submete). Node não precisa estar
instalado: o worker roda no processo Node do Orca e o contrato vai embutido — nada é lido de
`~/.config/opencode` em runtime e o plugin não usa rede.

**Ressalva:** o texto normativo embutido descreve o workflow do OpenCode (`speckit.*`). Quem instala
recebe o gate, o indicador e a auditoria, mas o conteúdo pressupõe esse fluxo. O `check-drift` roda
só em desenvolvimento; numa cópia publicada, o `sha256` no cabeçalho do texto injetado é o que
permite conferir a origem.

## Ativação

```powershell
orca plugin dev load . --json
# se pedir consentimento:
orca plugin enable local.workflow-levels --approve <fingerprint>
orca plugin logs workflow-levels
```

Desinstalar/desabilitar restaura o comportamento anterior; nada em `~/.config/opencode` é alterado
pelo plugin (o script de sincronização apenas lê os arquivos canônicos).

## Estrutura

```text
orca-plugin.json        manifest (trusted-worker, hook, settings, status bar, comandos, eventos)
src/worker.ts           activate: cache, hook, comandos, indicador, relatório
src/declaration.ts      parser de "Nível N", marcador e bloco injetado
src/settings.ts         defaults, parsing e globs de projeto
src/store.ts            modelo do log/declaração, expurgo e teto
src/report.ts           agregação e texto do relatório
src/contract.ts         GERADO — texto embarcado do contrato
contract/               GERADO — cópia verificável do texto canônico
scripts/                sync e verificação de divergência
```
