# Tasks: Sanitização da superfície pública

**Input**: [spec.md](./spec.md) e [plan.md](./plan.md) aprovados
**Escopo desta etapa**: somente este arquivo de tarefas. As tarefas abaixo descrevem trabalho futuro; não autorizam implementação, publicação ou operações remotas.

## Ordem de execução

Executar as tarefas na ordem numerada. As tarefas de baseline e auditoria precedem qualquer edição para que as comparações e decisões de classificação usem o estado original. A geração dos artefatos precede os testes finais de drift e a validação completa.

## Fase 1 — Linha de base e auditoria

- [ ] T001 Capturar, antes de qualquer edição, a linha de base de `contract/workflow-levels.md` e de `CONTRACT_TEXT` em `src/contract.ts`: bytes do corpo global, marcador de integridade, valor SHA-256, presença/campos dos cabeçalhos e conteúdo runtime. Manter evidência de comparação local e não copiar valores de fontes ou identificadores locais para novos arquivos versionados.
- [ ] T002 Inventariar todos os arquivos versionados usando `git ls-files` e executar buscas automatizáveis por caminhos absolutos, diretórios de perfil/home, identificadores de usuário/host, ocorrências repetidas e cópias do conteúdo a sanitizar; revisar manualmente resultados, formas escapadas/codificadas, strings geradas e referências indiretas.
- [ ] T003 Classificar cada ocorrência encontrada na auditoria de T002 como: generalizar, tornar relativa, remover por ser transcrição/metadado, manter por ser inequivocamente fictícia, ou justificar contextualmente. Registrar a classificação sem reproduzir identificadores reais em documentação pública; incluir explicitamente o placeholder genérico de caminho Windows em `README.md:96` como exemplo a substituir por `<plugin-dir>`.

## Fase 2 — Sanitização da documentação

- [ ] T004 Sanitizar `README.md`, substituindo o placeholder de caminho Windows por `<plugin-dir>` e verificando que comandos e instruções continuam compreensíveis sem introduzir caminhos absolutos ou identificadores reais.
- [ ] T005 Sanitizar `specs/001-orca-workflow-levels/tasks.md`, substituindo caminhos locais reais por referências relativas à raiz do repositório ou placeholders genéricos, sem alterar o sentido das tarefas.
- [ ] T006 Sanitizar `specs/001-orca-workflow-levels/quickstart.md`: remover transcrições/resultados históricos e identificadores de ambiente/instalação; preservar passos concisos, genéricos e reproduzíveis; manter uma nota verdadeira e concisa de que o modo `blocking` só nega `inputKind` `orchestration`/`launch` quando não há declaração de nível, que dispatch por mailbox no CLI observado não aciona esse hook e que a submissão direta observada via `terminal send` é `driving` e não é negada.
- [ ] T007 Aplicar às demais ocorrências classificadas em T003 somente as correções cobertas pela especificação: generalizar os exemplos específicos de projeto em `README.md` e `orca-plugin.json` para placeholders neutros; em `src/worker.test.ts`, neutralizar somente os valores identificadores, sem alterar lógica, entradas relevantes, asserções, cobertura ou comportamento; atualizar `specs/001-orca-workflow-levels/contracts/contract-file.md` para documentar o formato gerado sem metadados (marcador estável, hash e corpo) e remover caminhos literais de fontes locais/home; atualizar `specs/001-orca-workflow-levels/data-model.md` para descrever somente o marcador e o hash no cabeçalho atual. Confirmar que detalhes removidos não foram deslocados para outro arquivo tracked e que eventuais exemplos mantidos são inequivocamente fictícios.

## Fase 3 — Metadados e artefatos do contrato

- [ ] T008 Ajustar `scripts/contract-lib.mjs` e/ou `scripts/sync-contract.mjs` para omitir exclusivamente as referências/campos `sources` e `generatedAt` do Markdown gerado e do cabeçalho de `CONTRACT_TEXT`; não alterar a construção, ordem ou conteúdo do corpo global.
- [ ] T009 Regenerar `contract/workflow-levels.md` e `src/contract.ts` por `node scripts/sync-contract.mjs`, sem editar manualmente os artefatos gerados; confirmar ausência de `sources` e `generatedAt` e igualdade byte por byte do corpo, do marcador de integridade e do valor SHA-256 em relação à linha de base de T001.
- [ ] T010 Verificar explicitamente que a **única diferença permitida no prompt runtime** (`CONTRACT_TEXT`) em relação à linha de base é a remoção das duas linhas de cabeçalho `sources` e `generatedAt`; comparar o texto integral, confirmando que todo o restante — inclusive política/corpo, marcador e hash — coincide byte por byte. Qualquer diferença adicional bloqueia a conclusão e não deve ser aceita como parte desta especificação.

## Fase 4 — Testes, drift e validação final

- [ ] T011 Atualizar ou adicionar testes de geração para comprovar que ambos os artefatos omitem `sources` e `generatedAt`, mantêm o marcador/hash e preservam exatamente o corpo esperado; garantir que os testes não dependam de timestamp ou caminho local.
- [ ] T012 Atualizar ou verificar `scripts/check-drift.mjs` para falhar se a geração reintroduzir os metadados ou modificar corpo/hash; executar `node scripts/check-drift.mjs` e confirmar ausência de divergência.
- [ ] T013 Executar a suíte de testes e verificações completas: `npm test`, `npm run check` e `npm run validate`; registrar resultados e impedimentos do ambiente, se houver. Executar novamente `node scripts/sync-contract.mjs` e confirmar que a segunda geração não produz diff.
- [ ] T014 Repetir a busca automatizada usando o inventário atualizado de `git ls-files` e a revisão contextual em **todos** os arquivos tracked, incluindo revisão focal de `README.md`, `orca-plugin.json`, `src/worker.test.ts`, `specs/001-orca-workflow-levels/contracts/contract-file.md` e `data-model.md`; confirmar ausência de identificadores locais reais, duplicatas/cópias não justificadas e caminhos absolutos candidatos, incluindo conteúdo escapado/codificado e referências indiretas. Confirmar também que o fixture contém apenas valores identificadores neutralizados, que os documentos de contrato refletem o formato metadata-free sem caminhos literais de fontes locais/home e que a nota `blocking` explicita a ausência de declaração como condição da negação. Resolver ou documentar justificadamente cada ocorrência restante.
- [ ] T015 Revisar novamente o quickstart para confirmar que os passos permanecem reproduzíveis e que a limitação funcional de `blocking` explicita a condição de ausência de declaração de nível, sem prometer bloqueio de dispatch por mailbox ou de submissões `driving` observadas.
- [ ] T016 Executar `git diff --check` e revisar o diff final; confirmar que as mudanças se limitam à sanitização especificada, sem alteração de comportamento/API, sem mudança adicional no prompt runtime, sem alteração de lógica, asserções, cobertura ou comportamento em `src/worker.test.ts`, e sem alegação de remoção de cópias já distribuídas.
- [ ] T017 Confirmar como gate de encerramento que não foram executados push/envio, publicação, merge, force-push, alteração de referências remotas ou reescrita/remoção de histórico. Tratar cada uma dessas ações como decisão futura separada, sujeita a aprovação explícita própria.

## Critérios de conclusão

- Todas as tarefas T001–T017 concluídas com evidência verificável; a varredura cobre 100% dos arquivos listados por `git ls-files` antes e depois das edições, com revisão focal de `README.md`, `orca-plugin.json`, `src/worker.test.ts`, `specs/001-orca-workflow-levels/contracts/contract-file.md` e `data-model.md`.
- O corpo global, o marcador de integridade e o SHA-256 permanecem byte por byte idênticos à linha de base nos artefatos Markdown e runtime; `sources` e `generatedAt` estão ausentes dos dois.
- A única diferença permitida em `CONTRACT_TEXT` é a remoção das duas linhas de cabeçalho `sources` e `generatedAt`; qualquer outra diferença runtime ou de comportamento/API está fora do escopo.
- Quickstart sem transcrições históricas nem identificadores ambientais, com instruções reproduzíveis e descrição correta da limitação de `blocking`, incluindo a condição de ausência de declaração de nível para a negação.
- Exemplos de projeto generalizados em `README.md` e `orca-plugin.json`; em `src/worker.test.ts`, somente valores identificadores neutralizados, preservando lógica, entradas relevantes, asserções, cobertura e comportamento; `specs/001-orca-workflow-levels/contracts/contract-file.md` documenta o formato gerado sem `sources`/`generatedAt` e não contém caminhos literais de fontes locais/home.
- Nenhuma ação remota, publicação ou operação de histórico foi inferida ou executada como consequência da sanitização local.
