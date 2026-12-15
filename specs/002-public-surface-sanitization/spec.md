# Feature Specification: Sanitização da superfície pública do Workflow Levels

**Feature Branch**: `002-public-surface-sanitization`

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "Especificar a sanitização ampla das informações públicas do plugin Workflow Levels. O repositório GitHub é público. Há caminhos locais pessoais em `specs/001-orca-workflow-levels/tasks.md` e `quickstart.md`; o contrato gerado `contract/workflow-levels.md` e `src/contract.ts` incluem políticas globais do OpenCode; quickstart divulga resultados de teste e limitações operacionais do hook/bloqueio. Definir requisitos para retirar identificadores locais e reduzir divulgação interna sem alterar comportamento/API do plugin sem aprovação explícita. Tratar remoção do histórico Git remoto, force-push e publicação como ações separadas que exigem aprovação explícita. Não implementar; sinalizar dúvidas para `speckit.clarify`."

## Contexto

O repositório do plugin é público. Parte da documentação e dos artefatos versionados pode expor caminhos de máquina/usuário, detalhes históricos de execução e metadados de geração. O corpo das políticas globais no contrato, inclusive em runtime, é uma exposição intencional e deve permanecer inalterado. As duas linhas de metadados do cabeçalho runtime (`sources` e `generatedAt`) podem ser removidas conforme a decisão registrada, sem alterar o corpo, o comportamento ou a API do plugin.

Esta especificação cobre a limpeza do conteúdo versionado na árvore de trabalho. Ela não autoriza alterações no histórico remoto, operações de force-push nem publicação de alterações.

## Decisões de `speckit.clarify`

1. **Contrato global e runtime — decidido**: manter público e inalterado, byte por byte, o corpo atual das políticas globais do workflow, inclusive o corpo entregue em runtime. A exposição do corpo é intencional. Remover de `CONTRACT_TEXT` somente as linhas de cabeçalho `sources` e `generatedAt`, conforme a decisão de metadados abaixo; o marcador estável e o hash do corpo permanecem inalterados. Não redigir, substituir ou modificar o corpo do contrato nem alterar comportamento/API.
2. **Quickstart — decidido**: remover transcrições históricas e identificadores de ambiente; substituí-los por passos genéricos, concisos e reproduzíveis. Manter uma nota concisa e verdadeira sobre a limitação funcional observada do modo blocking; não ocultar essa limitação.
3. **Metadados dos artefatos de contrato — decidido**: remover as referências às fontes do contrato e o timestamp `generatedAt` tanto do artefato Markdown quanto do `CONTRACT_TEXT` injetado em runtime. No prompt runtime, somente essas duas linhas de cabeçalho podem mudar; o marcador estável de integridade, o hash e o corpo do contrato devem permanecer byte por byte inalterados. A geração pode ser ajustada para retirar esses metadados. Isso não autoriza redaction ou alteração do corpo global, comportamento ou API.
4. **Escopo da varredura — decidido**: verificar todos os arquivos versionados do repositório em busca de identificadores locais, ocorrências repetidas desses identificadores e cópias do conteúdo a sanitizar, não apenas os arquivos prioritários.
5. **Histórico e publicação — confirmado**: reescrita de histórico, force-push e publicação continuam sendo ações separadamente gated; nenhuma está autorizada por esta especificação.
6. **Exemplos de caminhos/projetos — esclarecido por decisão do usuário**: generalizar os exemplos ainda específicos em `README.md`, `orca-plugin.json` e no fixture de `src/worker.test.ts`, usando placeholders neutros em vez de nomes ou caminhos de projeto. As ocorrências encontradas são identificadores de exemplo/projeto; não há confirmação de que sejam caminhos pessoais. Ainda assim, a decisão é generalizá-las. No fixture, limitar a mudança a nomes/valores de exemplo: os testes devem conservar as mesmas entradas relevantes, asserções e comportamento coberto.
7. **Limitação do modo blocking — preservar descrição factual**: manter explícito que o modo só nega eventos `orchestration`/`launch` sem declaração; no CLI observado, dispatch de orquestração via mailbox não aciona esse hook, e a submissão direta observada (`terminal send`) é `driving` e não é negada.

**Bloqueios restantes**: não há decisão de clarificação pendente para esta especificação. A implementação continua fora do escopo desta etapa; qualquer futura remoção de identificadores/metadados deve respeitar os limites acima. Reescrita de histórico, force-push e publicação exigem autorizações próprias e permanecem não autorizadas.

## User Scenarios & Testing

### User Story 1 — Publicar documentação sem identificadores locais (Priority: P1)

Como mantenedor do plugin, quero que os arquivos versionados não exponham caminhos pessoais ou identificadores específicos da máquina, para que o repositório público não revele informações do ambiente de desenvolvimento.

**Why this priority**: caminhos locais são identificadores diretos e podem permanecer em histórico e cópias públicas mesmo depois da limpeza da versão atual.

**Independent Test**: inspecionar todos os arquivos versionados e executar uma busca por padrões de caminhos absolutos, diretórios de perfil/home, nomes de usuário e caminhos de checkout; cada ocorrência deve ser removida ou justificada como exemplo claramente fictício e genérico.

**Acceptance Scenarios**:

1. **Given** a documentação de tarefas contém um caminho local de checkout, **When** o conteúdo público é sanitizado, **Then** instruções equivalentes usam caminhos relativos à raiz do repositório ou placeholders genéricos.
2. **Given** um exemplo precisa demonstrar uma variável de diretório local, **When** o exemplo é mantido, **Then** ele não identifica uma pessoa, host, perfil ou caminho de máquina real.
3. **Given** uma nova revisão da documentação, **When** a verificação de exposição é executada sobre arquivos versionados, **Then** caminhos locais pessoais conhecidos são detectados antes de considerar a revisão pronta.

---

### User Story 2 — Sanitizar metadados do contrato e histórico do quickstart (Priority: P1)

Como usuário ou visitante do repositório público, quero que os artefatos de contrato omitam metadados de fonte/data e que o quickstart não exponha transcrições históricas nem identificadores de ambiente, preservando o conteúdo global intencional e uma descrição verdadeira da limitação observada do modo blocking.

**Why this priority**: os artefatos gerados e o quickstart são conteúdo público; metadados de origem, transcrições históricas e identificadores de ambiente não são necessários para entender o contrato ou reproduzir os passos genéricos.

**Independent Test**: confirmar que o corpo do contrato global permanece byte por byte inalterado e que o comportamento/API não mudam; que nem o artefato Markdown nem o `CONTRACT_TEXT` runtime incluem as linhas `sources` e `generatedAt`, mantendo o marcador estável de integridade, o hash e todo o corpo; e que o quickstart não contém transcrições históricas ou identificadores de ambiente, usa passos genéricos reproduzíveis e informa concisamente a limitação observada do modo blocking.

**Acceptance Scenarios**:

1. **Given** o contrato global atual contém políticas do OpenCode, **When** esta sanitização é aplicada, **Then** o corpo do contrato permanece público e byte por byte inalterado, assim como o comportamento/API; as mudanças de prompt runtime ficam limitadas à remoção das linhas de cabeçalho `sources` e `generatedAt`, sem redigir ou substituir o corpo.
2. **Given** o artefato Markdown ou o `CONTRACT_TEXT` runtime contém referências às fontes ou o timestamp `generatedAt`, **When** os metadados são sanitizados, **Then** somente essas linhas de cabeçalho são removidas, enquanto o marcador estável de integridade, o hash e o corpo do contrato são preservados byte por byte; a geração pode ser ajustada para satisfazer essa remoção de metadados.
3. **Given** o quickstart contém transcrições históricas ou identificadores de ambiente, **When** é sanitizado, **Then** esses itens são removidos e substituídos por passos genéricos, concisos e reproduzíveis.
4. **Given** há uma limitação funcional observada no modo blocking, **When** o quickstart é sanitizado, **Then** uma nota concisa e verdadeira sobre essa limitação permanece e não é ocultada.
5. **Given** a sanitização pode afetar texto runtime, comportamento ou API observável, **When** a alteração considerada excede a remoção das duas linhas de metadados `sources` e `generatedAt` no cabeçalho do prompt, **Then** ela não é implementada por esta especificação; o corpo do contrato permanece byte por byte inalterado e o comportamento/API não muda.
6. **Given** README, manifest ou fixture de teste contém exemplos específicos do projeto, **When** os exemplos são generalizados, **Then** usam placeholders neutros; os valores encontrados são tratados como exemplos/identificadores de projeto não confirmados como caminhos pessoais, mas são substituídos por decisão do usuário. A atualização do fixture não altera o comportamento nem a cobertura dos testes.

---

### User Story 3 — Manter a limpeza da árvore de trabalho separada de ações remotas (Priority: P1)

Como responsável pelo repositório, quero que a edição dos arquivos atuais não seja interpretada como autorização para reescrever histórico remoto, forçar atualizações ou publicar mudanças, para manter controle explícito sobre ações irreversíveis ou externas.

**Why this priority**: o repositório é público e a limpeza dos arquivos atuais não elimina automaticamente cópias históricas nem deve iniciar operações remotas.

**Independent Test**: revisar o plano e os comandos propostos para a limpeza; verificar que nenhuma operação remota ou publicação ocorre sem aprovação específica para aquela ação.

**Acceptance Scenarios**:

1. **Given** a árvore de trabalho foi sanitizada, **When** as alterações locais são revisadas, **Then** nenhum histórico remoto é removido ou reescrito por consequência automática.
2. **Given** existe proposta para remover material do histórico Git remoto, **When** essa ação é considerada, **Then** ela exige aprovação explícita separada e não é inferida da aprovação da sanitização dos arquivos atuais.
3. **Given** existe proposta de force-push, **When** essa ação é considerada, **Then** ela exige aprovação explícita própria, distinta da aprovação para remoção do histórico remoto.
4. **Given** existem alterações sanitizadas ainda não publicadas, **When** se propõe publicar, enviar ou mesclar essas alterações em um destino público, **Then** publicação exige aprovação explícita própria, distinta das aprovações para sanitização local, remoção de histórico ou force-push.

## Edge Cases

- Um caminho absoluto pode aparecer em texto, comentário, exemplo de comando, saída de teste ou string escapada em código; todos devem ser considerados na varredura.
- A geração de artefatos pode reintroduzir referências de fonte ou `generatedAt`; o mecanismo pode ser ajustado para omitir somente essas duas linhas de metadados tanto no Markdown quanto no cabeçalho de `CONTRACT_TEXT`, preservando hash, marcador de integridade e corpo byte por byte.
- A presença intencional das políticas globais no corpo do contrato não deve ser confundida com os metadados de fonte/data a remover; não se deve redigir nem alterar o corpo global no Markdown ou em runtime.
- `src/contract.ts`/`CONTRACT_TEXT` pode ser atualizado somente para retirar as linhas de cabeçalho `sources` e `generatedAt`; nenhuma outra parte do prompt runtime pode mudar, salvo o efeito mecânico dessas duas remoções.
- A limpeza dos arquivos na revisão atual não elimina informação já presente em commits, tags, forks, caches ou clones públicos.
- Aprovação para uma ação não autoriza implicitamente nenhuma das outras: sanitização de arquivos, remoção de histórico remoto, force-push e publicação são decisões distintas.
- Se um item de documentação mistura instruções úteis e detalhes sensíveis, a decisão de manter, generalizar ou remover deve ser registrada, não resolvida por substituição automática.

## Requirements

### Functional Requirements

- **FR-001**: A sanitização MUST identificar e remover caminhos locais pessoais e identificadores reais de máquina/usuário dos arquivos públicos versionados; exemplos necessários MUST usar valores fictícios e genéricos ou caminhos relativos.
- **FR-002**: A revisão MUST cobrir, no mínimo, `specs/001-orca-workflow-levels/tasks.md`, `specs/001-orca-workflow-levels/quickstart.md`, `contract/workflow-levels.md` e `src/contract.ts`, além de localizar cópias equivalentes em outros arquivos versionados.
- **FR-003**: O corpo atual das políticas globais do OpenCode MUST permanecer público e byte por byte inalterado no Markdown e no prompt runtime; sua exposição é intencional.
- **FR-004**: `contract/workflow-levels.md` e `src/contract.ts`/`CONTRACT_TEXT` MAY ser alterados exclusivamente para remover do cabeçalho as linhas de referências às fontes (`sources`) e `generatedAt`. O gerador de redaction MUST NOT redigir ou substituir o corpo global; qualquer ajuste no gerador de artefatos MUST limitar-se a omitir esses metadados. No prompt runtime, nenhuma outra linha pode mudar.
- **FR-005**: Os artefatos Markdown e runtime MUST NOT conter as linhas de cabeçalho de referências às fontes nem `generatedAt`; MUST manter o marcador estável de integridade, o hash e todo o corpo do contrato byte por byte inalterados.
- **FR-006**: Nenhuma alteração de comportamento, assinatura, comando, configuração, hook ou outra API observável do plugin MUST ser implementada nesta especificação. A única diferença runtime autorizada é remover as duas linhas de metadados do cabeçalho; o corpo do contrato permanece byte por byte inalterado.
- **FR-007**: O quickstart MUST remover transcrições históricas e identificadores de ambiente e substituí-los por passos genéricos, concisos e reproduzíveis; MUST manter uma nota concisa e verdadeira de que o modo `blocking` só nega eventos `orchestration`/`launch` sem declaração, de que dispatch de orquestração via mailbox no CLI observado não aciona esse hook e de que a submissão direta observada (`terminal send`) é `driving` e não é negada.
- **FR-008**: A sanitização MUST evitar deslocar identificadores locais ou conteúdo duplicado removido para outro arquivo versionado, comentário, exemplo, string gerada ou artefato equivalente.
- **FR-009**: A verificação MUST cobrir todos os arquivos versionados do repositório, buscando identificadores locais, ocorrências repetidas desses identificadores e cópias do conteúdo sanitizado, e MUST incluir busca automatizável e revisão contextual para falsos negativos, conteúdo codificado/escapado e referências indiretas.
- **FR-010**: Alterações na árvore de trabalho MUST NOT apagar, reescrever ou modificar histórico Git remoto.
- **FR-011**: Remoção de histórico Git remoto MUST ser tratada como ação separada, sujeita a aprovação explícita própria.
- **FR-012**: Force-push MUST ser tratado como ação separada, sujeita a aprovação explícita própria; aprovação para remoção de histórico não o autoriza automaticamente.
- **FR-013**: Publicação, envio ou merge de alterações sanitizadas em destino público MUST ser tratado como ação separada, sujeita a aprovação explícita própria.
- **FR-014**: Esta etapa de especificação MUST NOT implementar alterações, publicar conteúdo, alterar referências remotas ou executar operações de reescrita de histórico.
- **FR-015**: Os exemplos de caminho/projeto em `README.md`, `orca-plugin.json` e `src/worker.test.ts` MUST ser generalizados para placeholders neutros, mesmo quando não houver confirmação de que o valor original seja um caminho pessoal. Para os fixtures de teste, a mudança MUST limitar-se aos valores identificadores e preservar as mesmas entradas, asserções e comportamento coberto; não autoriza mudança de lógica ou de comportamento do plugin.

## Success Criteria

### Measurable Outcomes

- **SC-001**: 100% dos arquivos versionados passam por busca automatizada e revisão contextual de identificadores locais, repetições desses identificadores e cópias do conteúdo sanitizado antes de aprovar a sanitização.
- **SC-002**: A varredura dos arquivos versionados não encontra identificadores locais reais nem duplicatas não justificadas do material sanitizado.
- **SC-003**: A revisão confirma que o corpo global permanece byte por byte inalterado e o comportamento/API não muda; que as linhas de cabeçalho `sources` e `generatedAt` foram removidas do Markdown e do `CONTRACT_TEXT` runtime preservando marcador, hash e corpo; e que o quickstart cumpre as decisões registradas.
- **SC-004**: Um checklist de aprovação evidencia separadamente os estados de sanitização local, remoção de histórico remoto, force-push e publicação; nenhuma ação externa é inferida de outra.
- **SC-005**: A verificação não encontra cópias do conteúdo removido em outros arquivos versionados, salvo exceções explicitamente aprovadas e documentadas.
- **SC-006**: Os exemplos específicos em `README.md`, `orca-plugin.json` e `src/worker.test.ts` estão substituídos por placeholders neutros; a alteração do fixture mantém a cobertura e o comportamento dos testes, sem mudanças de implementação autorizadas por esta clarificação.

## Assumptions

- O repositório e os arquivos versionados são públicos ou destinados a publicação pública.
- Caminhos relativos à raiz e placeholders inequivocamente fictícios são aceitáveis em documentação pública.
- O escopo desta especificação é a superfície atual dos arquivos versionados; remoção de cópias já distribuídas requer decisão separada.
- A aprovação explícita deve ser específica à mudança de comportamento/API ou ação remota em questão, e não inferida de uma aprovação genérica da especificação.

## Out of Scope

- Implementar a sanitização nesta etapa.
- Alterar comportamento, corpo do contrato runtime ou API do plugin; somente a remoção explicitamente autorizada das linhas de metadados do cabeçalho runtime está permitida.
- Reescrever ou remover histórico Git remoto, tags ou referências.
- Executar force-push.
- Publicar, enviar ou mesclar alterações em repositório público.
- Prometer remoção de conteúdo de forks, caches, clones ou outros arquivos já distribuídos.
