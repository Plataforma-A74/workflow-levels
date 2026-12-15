# Implementation Plan: Sanitização da superfície pública

**Branch**: `002-public-surface-sanitization` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Especificação confirmada em `/specs/002-public-surface-sanitization/spec.md`.

## Summary

Sanitizar somente a superfície versionada atual: localizar ocorrências em **todos os arquivos tracked**; substituir caminhos absolutos locais reais nos documentos públicos por caminhos relativos ao repositório ou exemplos genéricos; simplificar o quickstart removendo transcrições históricas e identificadores de ambiente, sem perder instruções genéricas reproduzíveis nem a limitação observada do modo `blocking`; e retirar dos artefatos do contrato apenas os metadados de fontes e `generatedAt`. O corpo global, o marcador de integridade e o hash devem permanecer inalterados. No prompt runtime, a única diferença permitida é a remoção das duas linhas de metadados do cabeçalho; não se afirma que todo o texto runtime permanecerá idêntico. Não há mudança de comportamento/API nem operação remota autorizada.

## Technical Context

**Linguagem/versão**: JavaScript em módulos ES para os scripts de geração; TypeScript para o contrato embarcado; Markdown para a documentação.

**Componentes afetados na implementação futura**:

- `specs/001-orca-workflow-levels/tasks.md` e `specs/001-orca-workflow-levels/quickstart.md` — retirar caminhos reais e detalhes históricos identificadores, mantendo o conteúdo útil e reproduzível.
- `specs/001-orca-workflow-levels/data-model.md` — descrever o cabeçalho gerado atual sem campos de metadados removidos.
- `README.md`, `orca-plugin.json` e `src/worker.test.ts` — generalizar as ocorrências de exemplo específicas de caminho/projeto para placeholders neutros; no fixture de teste, alterar somente valores identificadores, preservando entradas relevantes, asserções, cobertura e comportamento.
- `specs/001-orca-workflow-levels/contracts/contract-file.md` — documentar o formato gerado sem metadados de fonte/data (marcador, hash e corpo) e remover caminhos literais das fontes locais/home.
- `scripts/contract-lib.mjs` e `scripts/sync-contract.mjs` — gerar artefatos sem referências de fontes nem `generatedAt`, sem alterar a construção do corpo global.
- `contract/workflow-levels.md` e `src/contract.ts` — regenerar os artefatos a partir do mecanismo ajustado; remover somente as duas linhas de metadados permitidas, mantendo byte por byte o corpo global, o marcador e o hash. No `CONTRACT_TEXT`, apenas as linhas `sources` e `generatedAt` do cabeçalho podem diferir da linha de base.
- `scripts/check-drift.mjs` e testes relacionados, se necessário — assegurar consistência do formato sem metadados e detectar divergência do corpo/hash.
- Demais arquivos tracked — inspecionar todos e corrigir somente ocorrências cobertas pela especificação; não deslocar conteúdo removido para outro arquivo.

**Persistência/modelo de dados**: nenhum.

**API/comportamento/runtime**: sem alteração. O corpo global usado em runtime continua byte por byte idêntico; no prompt injetado, a única diferença em relação à linha de base são as remoções das linhas de cabeçalho `sources` e `generatedAt`.

**Validação disponível**: `node scripts/sync-contract.mjs`, `node scripts/check-drift.mjs`, `npm test`, `npm run check` e `npm run validate`, conforme disponibilidade dos arquivos canônicos e do CLI Orca no ambiente de execução.

## Decisões confirmadas e limites

| Tema | Aplicação no plano |
|---|---|
| Cobertura da busca | Usar `git ls-files` como inventário; busca automatizada mais revisão contextual em todos os arquivos versionados, incluindo comentários, exemplos, strings escapadas/geradas e cópias. |
| Documentação pública | Converter caminhos absolutos reais em exemplos genéricos ou relativos à raiz do repositório. No quickstart, remover resultados/transcrições históricas e identificadores ambientais, preservando passos concisos e reproduzíveis. |
| Exemplos específicos do projeto | Generalizar os exemplos identificadores em `README.md`, `orca-plugin.json` e `src/worker.test.ts` para placeholders neutros. No fixture, limitar a alteração a valores identificadores, sem mudar entradas relevantes, asserções, cobertura ou comportamento dos testes. |
| Limitação `blocking` | Manter nota verdadeira e concisa: o modo só nega os `inputKind` `orchestration`/`launch` quando não há declaração de nível; no CLI observado, dispatch de orquestração segue por mailbox e não aciona esse hook, enquanto a submissão direta observada (`terminal send`) é `driving` e não é negada. Não prometer bloqueio que o caminho observado não oferece. |
| Artefatos do contrato | Remover somente referências de fontes e `generatedAt` do artefato Markdown e do cabeçalho de `CONTRACT_TEXT`. O hash permanece o mesmo porque o corpo coberto pelo hash não muda. Preservar byte por byte corpo, marcador e valor do hash; no prompt runtime, documentar como diferença permitida apenas a remoção dessas duas linhas do cabeçalho. |
| Documentação do arquivo de contrato | Atualizar `specs/001-orca-workflow-levels/contracts/contract-file.md` para descrever o formato gerado sem metadados — marcador, hash e corpo — e não incluir caminhos literais das fontes locais/home. |
| Ações fora da árvore local | Não reescrever histórico, alterar referências remotas, force-push, publicar, enviar ou mesclar. Cada ação futura continua exigindo autorização explícita própria. |

## Constitution Check

Não há constituição específica ratificada identificada para esta feature; os gates aplicáveis são as decisões e requisitos da spec.

| Gate | Origem | Status |
|---|---|---|
| Varredura de todos os arquivos tracked, com busca automatizada e revisão contextual | FR-002, FR-009, SC-001 | PASS — etapa obrigatória antes e depois das edições documentais |
| Exemplos de projeto generalizados e fixture sem mudança de comportamento | FR-015, SC-006 | PASS — neutralizar `README.md`, `orca-plugin.json` e `src/worker.test.ts`; verificar que o fixture conserva entradas, asserções e comportamento coberto |
| Contrato documentado no formato metadata-free e sem caminhos literais de fontes locais | FR-004, FR-005 | PASS — incluir `specs/001-orca-workflow-levels/contracts/contract-file.md` na atualização e na validação |
| Corpo global inalterado; diferença runtime restrita às duas linhas de metadados | FR-003, FR-004, FR-006 | PASS — comparação explícita antes/depois do corpo byte por byte e confirmação de que somente `sources` e `generatedAt` são removidos do cabeçalho de `CONTRACT_TEXT` |
| Marcador, hash e corpo do contrato preservados; fontes e `generatedAt` ausentes | FR-005, SC-003 | PASS — validação de artefato gerado e hash após regeneração |
| Quickstart reproduzível e limitação de `blocking` informada com precisão | FR-007 | PASS — revisão de conteúdo contra o comportamento observado descrito na spec |
| Sem ações remotas nem implementação nesta etapa de planejamento | FR-010–FR-014 | PASS — plano não executa mudanças; qualquer implementação posterior permanece local e ações externas separadas |

Sem violações a justificar.

## Plano de implementação

### Fase 1 — Inventário e linha de base

1. Enumerar todos os arquivos tracked com `git ls-files`; não limitar a inspeção aos arquivos prioritários.
2. Executar busca automatizável por padrões de caminhos absolutos, diretórios pessoais, identificadores de host/usuário e conteúdo conhecido a remover. Revisar resultados contextual e manualmente para falsos negativos, duplicatas, formas escapadas/codificadas e referências indiretas.
3. Incluir explicitamente no inventário e na revisão focal `README.md`, `orca-plugin.json`, `src/worker.test.ts` e `specs/001-orca-workflow-levels/contracts/contract-file.md`, além da cobertura integral de todos os arquivos tracked.
4. Registrar para cada ocorrência se será generalizada, tornada relativa, removida por ser transcrição/metadado ou mantida como exemplo inequivocamente fictício. Não incluir caminhos pessoais reais em exemplos, mensagens de teste ou documentação nova. A ocorrência descrita como “the generic Windows path placeholder in README.md:96” não é um caminho real de usuário; ainda assim, substituí-la por `<plugin-dir>` para que não reste candidato a caminho absoluto na varredura final de todos os arquivos tracked.
5. Capturar a linha de base pré-alteração do corpo do contrato, marcador, valor do SHA-256 e cabeçalhos dos dois artefatos; usar esses dados na comparação explícita pré/pós descrita em “Consistência de artefatos gerados”.

### Fase 2 — Documentação

1. Em `specs/001-orca-workflow-levels/tasks.md`, substituir caminhos locais reais por referências relativas/genéricas sem alterar o sentido das tarefas.
2. Em `specs/001-orca-workflow-levels/quickstart.md`, manter instruções concisas que possam ser repetidas por outro operador; retirar resultados datados, transcriptos, identificadores de instalação/ambiente e dados específicos da execução histórica.
3. Preservar no quickstart uma explicação concisa da limitação observada de `blocking`: a negação de `orchestration`/`launch` ocorre quando não há declaração de nível; distinguir isso do dispatch por mailbox no CLI observado e da submissão `driving` via `terminal send`.
4. Corrigir outras ocorrências documentais tracked encontradas pela varredura, sem transferir os detalhes removidos para outro local.
5. Substituir o placeholder genérico de caminho Windows atualmente presente em `README.md:96` por `<plugin-dir>`; registrar que a ocorrência original não era um caminho real de usuário, mas que a substituição evita um falso candidato a caminho absoluto na varredura final.
6. Generalizar em `README.md` e `orca-plugin.json` as ocorrências específicas do projeto encontradas na revisão para placeholders neutros.
7. Em `src/worker.test.ts`, substituir somente os valores de exemplo que identificam o projeto por placeholders neutros; conservar as mesmas entradas relevantes, asserções e comportamento coberto, sem alterar lógica do teste ou implementação do plugin.
8. Atualizar `specs/001-orca-workflow-levels/contracts/contract-file.md` para descrever o formato gerado metadata-free: marcador estável, hash e corpo, sem linhas de fontes ou `generatedAt`; remover caminhos literais das fontes locais/home e deixar claro que caminhos locais não integram o formato versionado.
9. Atualizar `specs/001-orca-workflow-levels/data-model.md` para descrever o cabeçalho gerado atual somente com o marcador estável e o hash do corpo, removendo a descrição obsoleta de metadados de fonte/data.

### Fase 3 — Metadados dos artefatos gerados

1. Ajustar o gerador compartilhado para não emitir as linhas/campos de referências de fontes e `generatedAt` em `contract/workflow-levels.md` nem no texto `CONTRACT_TEXT` de `src/contract.ts`.
2. Manter inalterada a construção do corpo global. Não redigir, resumir ou reordenar seu texto; no `CONTRACT_TEXT`, limitar a diferença efetiva à remoção das linhas de cabeçalho `sources` e `generatedAt`. Não alterar o gerador de redaction, assinaturas, comandos, configurações ou hooks.
3. Continuar calculando o SHA-256 sobre exatamente o mesmo corpo; manter o marcador de integridade e o valor do hash. Regenerar os dois artefatos pelo script, sem edição manual divergente.
4. Atualizar/verificar testes de geração e drift para cobrir ausência dos dois metadados, presença do marcador/hash e igualdade exata do corpo esperado. A verificação não deve depender de timestamp ou caminho local.

### Fase 4 — Verificação final e limites de entrega

1. Repetir a varredura automatizada e revisão contextual sobre **todos** os arquivos listados por `git ls-files`; conferir que identificadores locais reais e cópias não justificadas do material removido não restaram.
2. Conferir que quickstart conserva passos reproduzíveis e que sua nota `blocking` explicita a condição de ausência de declaração de nível, além de permanecer concisa e factualmente consistente com a limitação observada.
3. Comparar explicitamente os estados pré e pós em `contract/workflow-levels.md` e `src/contract.ts`: o corpo global deve ser byte por byte idêntico; o marcador de integridade e o valor do SHA-256 devem ser idênticos; `sources` e `generatedAt` devem estar ausentes dos metadados de ambos. Em `CONTRACT_TEXT`, registrar que a única diferença permitida no prompt injetado são essas duas linhas removidas do cabeçalho; todo o restante, incluindo o corpo, marcador e hash, deve coincidir byte por byte. Não declarar que todo o texto runtime permanece idêntico.
5. Executar `node scripts/check-drift.mjs`, `npm test`, `npm run check` e `npm run validate` quando as dependências/arquivos canônicos do ambiente permitirem. Executar novamente `node scripts/sync-contract.mjs` e verificar que não produz diff, demonstrando consistência dos artefatos gerados.
6. Revisar `git diff --check` e o diff final para confirmar que só os arquivos pertinentes à sanitização mudaram e que não houve alteração de comportamento/API.
7. Fazer revisão focal pós-edição de `README.md`, `orca-plugin.json` e `src/worker.test.ts`: confirmar que os exemplos foram generalizados e que o diff do fixture modifica apenas identificadores, mantendo entradas relevantes, asserções e comportamento coberto; executar `npm test` junto das verificações gerais.
8. Validar `specs/001-orca-workflow-levels/contracts/contract-file.md`: descrever somente o formato gerado sem metadados (marcador, hash e corpo) e não conter caminhos literais das fontes locais nem diretórios home. Incluir o arquivo na busca automatizada e na revisão contextual de caminhos, além da busca geral tracked.
9. Validar `specs/001-orca-workflow-levels/data-model.md`: documentar somente o marcador estável e o hash como cabeçalho gerado atual, sem descrever os metadados antigos como campos presentes.
10. Não executar comandos de push, publicação, merge, force-push ou reescrita/remoção de histórico; não alegar remoção de cópias já distribuídas.

## Project Structure

```text
specs/002-public-surface-sanitization/
└── plan.md                         # este plano
specs/001-orca-workflow-levels/
├── tasks.md                        # substituir caminhos locais reais
├── quickstart.md                   # instruções genéricas; retirar histórico/identificadores
├── data-model.md                   # documentar o cabeçalho atual sem metadados removidos
└── contracts/contract-file.md      # formato metadata-free; sem caminhos literais de fontes locais
README.md                           # generalizar exemplo específico do projeto
orca-plugin.json                    # generalizar exemplo específico do projeto
src/worker.test.ts                  # generalizar fixture sem mudar comportamento
scripts/
├── contract-lib.mjs                # formato do cabeçalho/artefato gerado
├── sync-contract.mjs               # geração
└── check-drift.mjs                 # consistência
contract/workflow-levels.md          # artefato gerado; corpo preservado
src/contract.ts                     # artefato/runtime gerado; corpo preservado
```

**Structure Decision**: manter a estrutura existente. Os arquivos de contrato são derivados por `scripts/sync-contract.mjs`; mudanças futuras nos artefatos devem vir do gerador para evitar drift. A inspeção abrange o inventário completo tracked, mesmo quando um arquivo não aparece na lista acima.

## Consistência de artefatos gerados

- `contract/workflow-levels.md` e `src/contract.ts` devem ser produzidos pelo mesmo gerador e refletir o mesmo corpo/hash.
- Comparação pré/pós obrigatória: (a) corpo global — idêntico byte por byte nos dois artefatos; (b) marcador de integridade — idêntico; (c) valor SHA-256 — idêntico; (d) metadados — as linhas `sources` e `generatedAt` presentes na linha de base são removidas dos dois artefatos.
- No prompt injetado em `CONTRACT_TEXT`, a diferença runtime permitida é exatamente a remoção dessas duas linhas de cabeçalho. O restante do texto runtime, incluindo corpo, marcador e hash, deve coincidir byte por byte com a linha de base; não se deve alegar que todo o texto runtime permanece idêntico.
- `check-drift` e os testes devem falhar se uma geração reintroduzir os metadados proibidos ou modificar o corpo/hash; uma segunda geração sem mudanças nas fontes deve deixar a árvore limpa.
- A aprovação desta sanitização local não autoriza publicação, push, merge, force-push nem tratamento do histórico remoto.
