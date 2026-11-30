# Módulo 03 — IA com a API da OpenAI

Exemplos práticos de engenharia de prompt em TypeScript:

- **Role prompting**: personas definidas via _system prompt_.
- **Prompt estruturado**: tarefa → contexto → dados delimitados → formato de saída (JSON).
- **Reflection / autocrítica**: rascunho → revisão → resposta final.
- **Resiliência**: novas tentativas com backoff exponencial, jitter e `Retry-After`.
- **Streaming**: chat no terminal com histórico e janela de contexto.
- **Memória**: janela deslizante, compressão por resumo e persistência das sessões em SQLite.
- **Guardrails**: validação da entrada (tamanho e termos sensíveis bloqueados).

## Requisitos

- Node.js **22.18+** (executa `.ts` nativamente, sem build nem `ts-node`)
- Uma chave da OpenAI

## Como rodar

```bash
npm install
npm run env:setup   # cria .env.local a partir de .env.example
# edite .env.local e preencha OPENAI_API_KEY

npm start           # análise de contrato com persona + autocrítica + perguntas de acompanhamento
npm run chat        # chat interativo com streaming ('sair' ou Ctrl+C encerra)

npm run chat -- <id>  # retoma uma sessão salva (o id é exibido ao encerrar)
```

O histórico fica em `pos_ia_m3.db` (SQLite nativo do Node, `node:sqlite`), na pasta onde o comando
é executado. O arquivo é ignorado pelo Git.

## Scripts

| Script              | Descrição                             |
| ------------------- | ------------------------------------- |
| `npm start`         | Executa `src/index.ts`                |
| `npm run chat`      | Executa `src/chatbot.ts`              |
| `npm run typecheck` | Checagem de tipos (`tsc --noEmit`)    |
| `npm run format`    | Formata o código com Prettier         |
| `npm run check`     | Typecheck + verificação de formatação |

## Estrutura

```
src/
├── index.ts                    # demo: análise de contrato
├── chatbot.ts                  # demo: chat com streaming
├── ContextWindow.ts            # histórico com janela deslizante
├── config.ts                   # leitura e validação das variáveis de ambiente
├── types.ts                    # tipos compartilhados (Message, IRepository)
├── clients/openai.ts           # cliente singleton da OpenAI
├── prompts/
│   ├── personas.ts             # system prompts por especialidade
│   └── contractAnalysis.ts     # prompt de análise + parser/validador do JSON
└── utils/
    ├── completion.ts           # chamada de chat com retry (sem streaming)
    ├── generateWithCritique.ts # padrão rascunho → crítica → revisão
    ├── streamResponse.ts       # resposta em streaming
    ├── withRetry.ts            # backoff exponencial com jitter
    ├── errors.ts               # mensagens de erro amigáveis
    ├── messageRepository.ts    # persistência das mensagens em SQLite
    ├── estimateTokens.ts       # estimativa aproximada de tokens
    ├── maybeCompress.ts        # resume a parte antiga quando o contexto estoura
    ├── summarizeHistory.ts     # resumo de um histórico de mensagens
    ├── stitchContext.ts        # monta resumo + perfil + mensagens recentes
    └── validateInput.ts        # validação da entrada do usuário
```

## Variáveis de ambiente

| Variável         | Obrigatória | Padrão        |
| ---------------- | ----------- | ------------- |
| `OPENAI_API_KEY` | sim         | —             |
| `OPENAI_MODEL`   | não         | `gpt-4o-mini` |

> ⚠️ Nunca coloque chaves reais em `.env.example`: ele é versionado. Use `.env.local`, que o `.gitignore` ignora.
