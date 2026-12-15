# Contrato: arquivo de contrato gerado

**Feature**: 001-orca-workflow-levels

O texto normativo dos níveis não é editado no plugin. Ele é copiado de:

- `~/.config/opencode/instructions/workflow-decision.md` (taxonomia dos níveis e regras)
- `~/.config/opencode/AGENTS.md` (seções de cartão de perguntas e encerramento de tarefa)

## Formato de `contract/workflow-levels.md`

```markdown
<!-- workflow-levels:v1 -->
<!-- sources: ~/.config/opencode/instructions/workflow-decision.md; ~/.config/opencode/AGENTS.md -->
<!-- generatedAt: 2026-12-15T10:00:00.000Z -->
<!-- sha256: <hash do corpo abaixo do marcador> -->

# Níveis de execução (cópia verificável)

<conteúdo canônico, sem edição>
```

Regras:

1. O marcador `<!-- workflow-levels:v1 -->` é a **primeira linha** e é o que o hook procura para não reinjetar o contrato.
2. O corpo é copiado literalmente; nenhuma reescrita, resumo ou reordenação.
3. `sha256` cobre tudo abaixo do marcador; `scripts/check-drift.mjs` recalcula e compara.
4. Divergência → o script sai com código ≠ 0 e imprime o primeiro trecho divergente (arquivo, linha).
5. Se o diretório canônico não existir (ambiente sem OpenCode), a verificação **pula com aviso** e não falha — mas um canônico presente e diferente **sempre** falha (FR-009).
6. `src/contract.ts` é gerado no mesmo passo, exportando o texto como constante — o worker nunca lê o arquivo em runtime (FR-012).

## Invariantes

- Nenhum texto normativo nasce dentro do plugin.
- O cabeçalho nunca contém segredo, caminho de usuário além dos dois arquivos-fonte e do timestamp.
- Regerar o contrato não exige mudar código; apenas `node scripts/sync-contract.mjs` e nova versão do plugin.
