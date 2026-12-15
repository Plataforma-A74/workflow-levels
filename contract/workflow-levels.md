<!-- workflow-levels:v1 -->
<!-- sources: ~/.config/opencode/instructions/workflow-decision.md; ~/.config/opencode/AGENTS.md -->
<!-- generatedAt: 2026-12-15T03:20:28.640Z -->
<!-- sha256: 01e9645448d466ca2bab7b6ceaf39b4baf42c54e1fca8a20fd00e9d5b179182f -->

# Níveis de execução (cópia verificável)

Texto copiado dos arquivos canônicos. Não edite aqui: edite o canônico e rode
`node scripts/sync-contract.mjs`.

## `instructions/workflow-decision.md`

# Decisão de nível de execução

Declaração obrigatória na primeira ação de toda tarefa, antes de qualquer ferramenta:

> **Nível N — <nome>**: <justificativa em uma linha>

## Níveis

### Nível 1 — execução direta

Perguntas, leitura, inspeção de configuração/código e respostas factuais.
Não altera código de produto, não cria especificação e não decompõe tarefas.
Pode usar ferramentas de leitura/busca e comandos de diagnóstico.

### Nível 2 — Spec Kit

Alteração de código ou de comportamento que exige especificação antes da implementação.
Fluxo obrigatório: `speckit.specify` → `speckit.clarify` → `speckit.plan` → `speckit.tasks`,
com aprovação do usuário de `spec.md`, `plan.md` e `tasks.md` ANTES de editar código.

Critérios (qualquer um):

- múltiplos componentes ou camadas;
- banco + backend + frontend;
- requisitos ambíguos ou incompletos;
- migração de dados ou schema;
- novo módulo ou projeto;
- mudança que afeta contratos públicos.

### Nível 3 — Spec Kit + Ensemble

Nível 2 cujo `tasks.md` tem tarefas independentes que podem rodar em paralelo com
responsabilidade e verificação claras.

Fluxo adicional (Orca, agente `opencode2`): `run-create` → `task-create --deps` →
`worker-start --agent opencode2` → review → `worker-release` → cleanup.

Fallback: OpenCode Ensemble (`team_*`) somente se o Orca estiver indisponível.
Especificação: `~/.config/opencode/instructions/orca-orchestration-especificacao.md`.

## Regras

- A declaração é obrigatória inclusive no Nível 1.
- Não reclassificar para "simples" uma tarefa que atenda critério de Nível 2.
- Em dúvida entre 1 e 2, declarar 2 e confirmar com o usuário.
- Em dúvida entre 2 e 3, começar em 2; promover a 3 somente após `tasks.md` aprovado.
- `todowrite` não substitui `tasks.md`; perguntas ad-hoc não substituem `speckit.clarify`.
- Em qualquer dúvida, em qualquer nível, usar cartão de pergunta com opções (`question`;
  em worker Orca: `ask`/gate) antes de agir — nunca presumir ou decidir em silêncio.
- Ao final de toda tarefa, dizer explicitamente o que se espera do usuário; havendo mais
  de uma ação possível, apresentar cartão de botões de escolha (`question`).

## Exemplos

| Tarefa | Nível |
|---|---|
| "Onde está configurado X?" | 1 |
| Corrigir um typo em um arquivo | 1 |
| Adicionar campo a um formulário com regra de negócio | 2 |
| Migrar schema + ajustar API + tela | 2 |
| Implementar 4 módulos independentes de um plano aprovado | 3 |

## `AGENTS.md` — cartões de perguntas e encerramento de tarefa

## Cartões de perguntas: obrigatório em toda dúvida

Sempre, incondicionalmente e em todas as situações de dúvida — em qualquer nível (1, 2 ou
3), em qualquer tarefa e por qualquer agente — usar cartões de perguntas e respostas com
opções para estabelecer escolhas precisas. Nunca presumir, inferir ou decidir em silêncio
quando houver mais de um caminho razoável; a dúvida não é motivo para avançar, é motivo
para perguntar.

Regras do cartão:

- usar o cartão de pergunta (`question`) sempre que houver ambiguidade de escopo,
  requisito, prioridade, design, nomenclatura, risco, ambiente, interpretação ou
  alternativa de implementação;
- apresentar 2–4 opções concretas e distintas, cada uma com o efeito da escolha em uma
  linha; a primeira é a recomendada e inclui "(Recomendado)" com justificativa curta;
- incluir sempre uma opção de parar/adiar quando a decisão puder esperar;
- fazer pergunta objetiva, com contexto suficiente para decidir sem reler o código;
- aguardar a resposta antes de agir; não executar nada em paralelo com uma suposição;
- se a resposta gerar nova dúvida, abrir novo cartão; a resposta é a decisão registrada e
  não deve ser reinterpretada depois sem novo cartão.

No Orca:

- coordenador (OpenCode): usar o cartão `question`;
- decisão que bloqueia task de worker: `orca orchestration gate-create --task <task_id>
  --question "<pergunta>" --options '["A","B"]'`;
- worker com dúvida: `orca orchestration ask --question "<pergunta>" --options "A,B"` e
  encerrar o turno para aguardar a resposta do coordenador — nunca editar por suposição;
- `send`/`reply` continuam para instrução operacional e resposta a pergunta; quando houver
  escolha entre alternativas, a pergunta deve carregar opções.

## Encerramento de tarefa: expectativa explícita do usuário

Ao final de toda tarefa, em qualquer nível, informar claramente **o que se espera do
usuário** (aprovar, revisar, responder, testar, mergear, aguardar ou nada) e o que
acontece depois de cada escolha. Sempre que existir mais de uma ação possível para o
usuário, usar o cartão de pergunta (`question`) com botões de escolha (2–4 opções
concretas, recomendada primeiro) em vez de encerrar com texto solto ou pergunta aberta.
Só encerrar sem cartão quando não houver decisão pendente; nesse caso, dizer
explicitamente que nenhuma ação é esperada do usuário.

