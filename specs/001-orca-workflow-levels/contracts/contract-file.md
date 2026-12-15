# Contrato: arquivo de contrato gerado

**Feature**: 001-orca-workflow-levels

O texto normativo dos níveis não é editado no plugin. Ele é copiado dos arquivos canônicos locais de configuração do OpenCode, que contêm a taxonomia dos níveis, as regras, os cartões de perguntas e as instruções de encerramento de tarefa. Os caminhos locais desses arquivos não fazem parte do formato versionado do contrato.

## Formato de `contract/workflow-levels.md`

```markdown
<!-- workflow-levels:v1 -->
<!-- sha256: <hash do corpo abaixo do marcador> -->

# Níveis de execução (cópia verificável)

<conteúdo canônico, sem edição>
```

Regras:

1. O marcador `<!-- workflow-levels:v1 -->` é a **primeira linha** e é o que o hook procura para não reinjetar o contrato.
2. O corpo é copiado literalmente; nenhuma reescrita, resumo ou reordenação.
3. `sha256` cobre o corpo canônico abaixo do cabeçalho; `scripts/check-drift.mjs` recalcula e compara.
4. Divergência → o script sai com código ≠ 0 e imprime o primeiro trecho divergente (arquivo, linha).
5. Se os arquivos canônicos não existirem (ambiente sem OpenCode), a verificação **pula com aviso** e não falha — mas um conteúdo canônico presente e diferente **sempre** falha (FR-009).
6. `src/contract.ts` é gerado no mesmo passo, exportando o texto como constante — o worker nunca lê o arquivo em runtime (FR-012).

## Invariantes

- Nenhum texto normativo nasce dentro do plugin.
- O cabeçalho contém somente o marcador estável e o hash; não contém `sources`, `generatedAt` nem caminhos locais.
- Regerar o contrato não exige mudar código; apenas `node scripts/sync-contract.mjs` e nova versão do plugin.
