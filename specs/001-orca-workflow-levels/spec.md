# Feature Specification: Plugin Orca — Níveis de Execução

**Feature Branch**: `001-orca-workflow-levels`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Transformar o workflow de níveis de execução (Nível 1/2/3 hoje descrito em `~/.config/opencode/AGENTS.md` e `instructions/workflow-decision.md`) em um plugin Orca com configuração e ativação, mantendo o texto existente como fonte de verdade e adotando enforcement consultivo por padrão."

## Contexto

Hoje o workflow de níveis vale apenas para agentes que leem `AGENTS.md` (o OpenCode). Agentes lançados pelo Orca que não leem esse arquivo — por exemplo um worker de outro harness — recebem só o prompt de dispatch, sem o contrato de níveis, sem a obrigação de declarar o nível e sem registro de que a declaração ocorreu. O plugin fecha esse ponto cego sem substituir nem reescrever o que já existe.

## Clarifications

### Session 2026-12-15

- Q: Por quanto tempo o histórico de declarações e dispatches deve ser mantido? → A: 30 dias, com expurgo automático do registro de dispatches; o nível corrente da sessão não expira.
- Q: Uma declaração feita pelo operador pela paleta deve satisfazer o gate de dispatch em modo bloqueante? → A: Sim; vale até ser limpa, como declaração da sessão.
- Q: O "nível padrão" deve contar como declaração para relatório e gate, ou ser apenas uma sugestão? → A: Apenas sugestão; nunca conta como declaração, e o gate continua exigindo declaração explícita.
- Q: Como o relatório deve tratar um dispatch observado cujo workspace não é identificável? → A: Agrupar como "sem workspace" e manter na contagem total.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Contrato presente em todo dispatch (Priority: P1)

Um operador dispara uma tarefa por orquestração, por issue ou por `orca terminal send`. O agente recebe, junto com a tarefa, o contrato de níveis vigente e a instrução de declarar o nível antes de agir, mesmo que esse agente não leia `AGENTS.md`.

**Why this priority**: é o único ganho que hoje não existe em nenhum canal; sem ele o restante do plugin é apenas cosmético.

**Independent Test**: disparar uma tarefa por orquestração para um agente que não lê `AGENTS.md` e verificar que o prompt entregue contém o contrato e a exigência de declaração.

**Acceptance Scenarios**:

1. **Given** o plugin habilitado em modo consultivo e um dispatch de orquestração sem menção de nível, **When** o Orca submete o prompt, **Then** o prompt entregue ao agente contém o contrato de níveis e a exigência de declarar.
2. **Given** um dispatch que já declara o nível, **When** o Orca submete o prompt, **Then** o prompt segue sem duplicação do contrato e a declaração é registrada.
3. **Given** o plugin em modo desligado, **When** qualquer prompt é submetido, **Then** nada é alterado nem registrado.

---

### User Story 2 - Nível visível e ajustável pelo operador (Priority: P2)

O operador vê o nível declarado da sessão na barra de status e pode definir ou limpar esse nível pela paleta de comandos, inclusive quando ele mesmo digita o prompt (canal que não passa pelo plugin).

**Why this priority**: sem visibilidade a declaração do agente é invisível; sem ajuste manual o operador não tem como corrigir um dispatch digitado.

**Independent Test**: declarar um nível, conferir a barra de status; limpar o nível pela paleta e conferir que volta ao estado "não declarado".

**Acceptance Scenarios**:

1. **Given** uma sessão sem declaração, **When** o operador abre a barra de status, **Then** ela indica "não declarado".
2. **Given** uma sessão com nível declarado pelo agente, **When** o operador define outro nível pela paleta, **Then** a barra de status reflete o novo valor em até 2 segundos.
3. **Given** um nível definido, **When** o operador limpa o nível, **Then** a barra de status volta a "não declarado" e o estado anterior fica registrado no histórico.

---

### User Story 3 - Auditoria de adesão (Priority: P3)

O operador consulta um relatório com os dispatches recentes, quais chegaram sem declaração, quais o agente declarou e em que nível, para decidir com dados se o modo bloqueante pode ser adotado.

**Why this priority**: transforma a promoção para bloqueante em decisão medida, não em ato de fé.

**Independent Test**: gerar três dispatches (um com declaração, um sem, um manual) e verificar que o relatório distingue os três casos.

**Acceptance Scenarios**:

1. **Given** dispatches registrados, **When** o operador abre o relatório, **Then** vê por sessão: nível atual, origem da declaração (agente, operador, ausente) e horário.
2. **Given** o relatório aberto, **When** o operador compara duas janelas de tempo, **Then** consegue ver a proporção de dispatches sem declaração.

---

### Edge Cases

- Prompt **digitado pela pessoa** não passa pelo plugin: o nível não é exigido nem registrado automaticamente; o ajuste manual cobre esse caso.
- Agente executando em host **SSH ou WSL** não é interceptado; o relatório MUST listar essas sessões como "sem evento observado", fora do denominador de adesão, em vez de contá-las como adesão.
- Declaração com valor fora de 1/2/3 (por exemplo "Nível 4") é tratada como não declarada.
- Prompt que já contém o contrato (reentrega, retry) não recebe segunda cópia.
- Plugin desabilitado, com falha ou lento além do limite do Orca: o dispatch segue normalmente (falha aberta) em modo consultivo.
- Reinício do Orca: níveis e histórico sobrevivem; a barra de status volta a refletir o estado persistido.
- Vários terminais e workspaces ao mesmo tempo: nível e relatório são por sessão, sem vazamento entre elas.
- Dispatch observado cujo workspace não é identificável entra na contagem agrupado como "sem workspace", sem ser descartado nem listado como sessão sem evento observado.
- Texto do contrato muda no arquivo canônico: a verificação de divergência aponta a diferença antes de o plugin ser instalado.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O plugin MUST injetar o contrato de níveis no prompt submetido pelo Orca quando esse prompt não contiver declaração de nível e o modo não for "desligado".
- **FR-002**: O plugin MUST registrar, por sessão, o nível declarado, a origem (agente ou operador) e o horário, de forma persistente entre reinícios; o histórico de dispatches MUST ser retido por 30 dias com expurgo automático, e o nível corrente da sessão MUST NOT expirar.
- **FR-003**: O plugin MUST oferecer três modos de operação — desligado, consultivo (padrão) e bloqueante — alteráveis na interface de configuração, sem editar arquivos.
- **FR-004**: Em modo bloqueante, o plugin MUST recusar dispatch de orquestração ou de lançamento sem declaração de nível vigente, apresentando ao operador o motivo da recusa; a declaração do operador MUST valer como declaração da sessão até ser limpa.
- **FR-005**: O plugin MUST NOT recusar prompt digitado pela pessoa em nenhum modo.
- **FR-006**: O plugin MUST exibir o nível corrente da sessão em um indicador persistente, com estado explícito para "não declarado".
- **FR-007**: O operador MUST poder definir e limpar o nível da sessão por comando de paleta, com o resultado refletido no indicador em até 2 segundos.
- **FR-008**: O plugin MUST produzir um relatório de adesão por sessão e por janela de tempo dentro dos 30 dias retidos, distinguindo declaração do agente, declaração do operador e ausência de declaração; dispatches observados sem workspace identificável MUST ser agrupados como "sem workspace" e MUST permanecer na contagem total; sessões conhecidas que não tenham nenhum evento de dispatch na janela MUST aparecer à parte, fora do denominador de adesão.
- **FR-009**: O contrato embarcado no plugin MUST ser uma cópia verificável do texto canônico vigente, e a verificação de divergência MUST falhar de forma explícita quando os dois não coincidirem.
- **FR-010**: O plugin MUST permitir restringir a atuação a determinados projetos; sem restrição configurada, atua em todos.
- **FR-011**: O plugin MUST NOT alterar `AGENTS.md`, `instructions/workflow-decision.md`, os comandos `speckit.*` nem `orca.yaml`; desabilitar ou remover o plugin MUST restaurar exatamente o comportamento atual.
- **FR-012**: O plugin MUST operar sem acesso à rede e sem ler arquivos fora da própria pasta de instalação.
- **FR-013**: O plugin MUST funcionar quando o agente do dispatch não lê `AGENTS.md`, sem depender do harness do agente.
- **FR-014**: Toda falha do plugin durante um dispatch MUST deixar o dispatch seguir (falha aberta em todos os modos, inclusive bloqueante) e MUST ficar registrada para diagnóstico, com notificação conforme a configuração.
- **FR-015**: O nível padrão configurado MUST NOT ser contabilizado como declaração no relatório nem liberar o gate do modo bloqueante; ele serve apenas como orientação exibida ao agente e no indicador.

### Key Entities

- **Declaração**: nível atribuído a uma sessão; atributos semânticos: nível (1/2/3), origem (agente, operador), horário, sessão, workspace.
- **Contrato**: texto normativo dos níveis; atributos: versão/hash, origem canônica, data de sincronização.
- **Configuração**: modo de operação, nível padrão (apenas sugestão exibida ao agente e no indicador, nunca contabilizado como declaração), restrição por projeto, canais observados.
- **Evento de dispatch**: tentativa de submissão de prompt **observada pelo plugin** (o que o plugin não vê não gera evento); atributos: sessão, workspace, origem do dispatch, presença de declaração, decisão tomada (passou, injetado, recusado, falhou), horário; retido por 30 dias.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Com o plugin fora do modo desligado, 100% dos dispatches submetidos pelo Orca a agentes que não leem `AGENTS.md` chegam com o contrato de níveis ou com declaração já presente, verificável por amostragem em 10 dispatches.
- **SC-002**: O operador obtém a proporção de dispatches sem declaração em um único comando, nas janelas de 14 e 30 dias exibidas no mesmo relatório.
- **SC-003**: Definir ou limpar o nível manualmente leva no máximo um comando e aparece no indicador em até 2 segundos.
- **SC-004**: A verificação de divergência do contrato detecta qualquer alteração no texto canônico em 100% dos casos testados e falha com mensagem que aponta o trecho divergente.
- **SC-005**: Habilitar, desabilitar ou trocar o modo de operação exige no máximo uma ação de interface, sem edição de arquivos, e tem efeito no dispatch seguinte.
- **SC-006**: Em duas semanas de uso consultivo, a taxa de dispatches sem declaração cai pelo menos 50% em relação à primeira medição.

## Assumptions

- O Orca instalado (1.4.310) já oferece os pontos de interceptação e a configuração em interface necessários; hosts mais antigos que 1.4.248 ficam fora de escopo.
- Só é interceptável o que o Orca submete; prompt digitado pela pessoa e agentes em SSH/WSL permanecem fora do alcance na v0.1.
- O OpenCode continua lendo `AGENTS.md` como hoje; o plugin é complemento, não substituto.
- `instructions/workflow-decision.md` e as seções de cartão/encerramento do `AGENTS.md` continuam sendo a fonte de verdade; nenhum texto normativo é reescrito neste escopo.
- Um único host local, com agentes locais; distribuição se dá por pasta ou repositório Git, sem catálogo público na v0.1.
- O produto é operado por um único operador, que é também quem aprova as mudanças de modo.

## Out of Scope

- Bloqueio por ferramenta individual do agente (ex.: impedir escrita/edição antes da spec).
- Plugin equivalente para o OpenCode e qualquer compartilhamento de estado com ele.
- Painel dedicado no Orca para o workflow.
- Migração ou enxugamento de `AGENTS.md` e de `workflow-decision.md`.
- Funcionamento em hosts SSH/WSL e em múltiplos operadores.
