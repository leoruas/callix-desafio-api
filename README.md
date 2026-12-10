# Rocket Launches — API

API HTTP que entrega ao front ([callix-desafio-front](https://github.com/leoruas/prvt-callix-desafio-front)) os lançamentos da **SpaceX**. Os dados vêm da [Launch Library 2](https://thespacedevs.com/llapi) (LL2).

A API não tem banco de dados. Ela funciona como uma camada entre o front e a LL2:

- filtra só os lançamentos da SpaceX;
- reduz o payload da LL2 aos campos que o front usa;
- guarda as respostas em cache, por causa do limite de requisições da LL2;
- padroniza os erros em JSON.

## Stack

| Ferramenta               | Uso                                      |
| ------------------------ | ---------------------------------------- |
| Node.js + TypeScript     | Runtime e tipagem                        |
| Hono + @hono/node-server | Rotas, middlewares e servidor HTTP       |
| tsx                      | Execução em desenvolvimento, com recarga |

Não há outras dependências: as chamadas à LL2 usam o `fetch` nativo do Node, e o cache é implementado em memória.

## Como rodar

Requer Node.js 22.9+, por causa da flag `--env-file-if-exists` usada nos scripts.

```bash
npm install
cp .env.example .env   # ajuste as variáveis, se precisar
npm run dev            # http://localhost:3000/api
```

Outros scripts:

```bash
npm run typecheck   # checagem de tipos
npm run build       # compila para dist/
npm start           # roda o build (dist/index.js)
```

O `.env` é carregado pelo próprio Node. Sem ele, a API sobe com os valores padrão.

### Variáveis de ambiente

| Variável                     | Padrão                              | Descrição                                                                        |
| ---------------------------- | ----------------------------------- | -------------------------------------------------------------------------------- |
| `PORT`                       | `3000`                              | Porta HTTP da API.                                                               |
| `CORS_ORIGIN`                | `http://localhost:5173`             | Origem autorizada pelo CORS (endereço do front).                                 |
| `LL2_BASE_URL`               | `https://ll.thespacedevs.com/2.3.0` | URL base da LL2. Em desenvolvimento, use `https://lldev.thespacedevs.com/2.3.0`. |
| `LL2_API_TOKEN`              | vazio                               | Token opcional da LL2, para um limite maior de requisições.                      |
| `LAUNCHES_CACHE_TTL_SECONDS` | `600`                               | Tempo de vida do cache dos lançamentos, em segundos.                             |

## Endpoints

Todas as rotas ficam sob o prefixo `/api`.

| Método | Rota                     | Resposta                                                        |
| ------ | ------------------------ | --------------------------------------------------------------- |
| GET    | `/api/health`            | `{ "status": "ok" }`                                            |
| GET    | `/api/launches/next`     | Próximo lançamento, ou `null` se não houver.                    |
| GET    | `/api/launches/last`     | Último lançamento realizado, ou `null`.                         |
| GET    | `/api/launches/upcoming` | Página de próximos lançamentos, do mais cedo ao mais tarde.     |
| GET    | `/api/launches/previous` | Página de lançamentos passados, do mais recente ao mais antigo. |

### Paginação

As listas aceitam `limit` e `offset` na query string:

| Parâmetro | Padrão | Faixa aceita |
| --------- | ------ | ------------ |
| `limit`   | `25`   | 1 a 100      |
| `offset`  | `0`    | 0 ou mais    |

Exemplo: `GET /api/launches/upcoming?limit=25&offset=25`

```jsonc
{
  "count": 120,
  "results": [
    /* lançamentos */
  ],
}
```

- `count` é o total de lançamentos da lista, não só da página.

### Formato de um lançamento

```json
{
  "id": "uuid",
  "name": "Falcon 9 Block 5 | Starlink Group 10-21",
  "net": "2026-12-10T14:00:00Z",
  "status": {
    "id": 1,
    "name": "Go for Launch",
    "abbrev": "Go",
    "description": "..."
  },
  "image": { "image_url": "https://..." },
  "launch_service_provider": { "id": 121, "name": "SpaceX" },
  "rocket": {
    "id": 1,
    "configuration": {
      "id": 1,
      "name": "Falcon 9",
      "full_name": "Falcon 9 Block 5"
    }
  },
  "mission": {
    "id": 1,
    "name": "Starlink Group 10-21",
    "description": "...",
    "type": "Communications"
  },
  "pad": {
    "id": 1,
    "name": "Space Launch Complex 40",
    "location": { "id": 1, "name": "Cape Canaveral SFS, FL, USA" }
  }
}
```

`image` e `mission` podem ser `null`. O contrato completo está em [launch.dto.ts](src/features/launches/launch.dto.ts).

### Erros

Todo erro responde em JSON no formato `{ "error": "mensagem" }`:

| Status | Quando                                                                               |
| ------ | ------------------------------------------------------------------------------------ |
| 400    | `limit` ou `offset` inválidos (a mensagem diz a faixa aceita).                       |
| 404    | Rota inexistente.                                                                    |
| 502    | A LL2 respondeu com erro.                                                            |
| 503    | A LL2 está fora do ar, demorou mais de 10 s ou o limite de requisições foi atingido. |
| 500    | Erro inesperado. O detalhe fica só no log do servidor.                               |

## Estrutura

O código é organizado por funcionalidade (_feature_). Tudo de lançamentos fica em `src/features/launches`. O que é genérico fica em `lib` e `config`.

```
src/
├── index.ts                    # app Hono: middlewares, rotas, 404 e tratamento de erros
├── config/
│   └── env.ts                  # variáveis de ambiente tipadas e validadas
├── lib/
│   ├── ll2Client.ts            # cliente HTTP da LL2 (timeout, token, erros)
│   └── cache.ts                # cache em memória para funções assíncronas
└── features/launches/
    ├── launches.routes.ts      # rotas e validação de limit/offset
    ├── launches.service.ts     # regras de negócio: listas, paginação e cache
    ├── ll2.types.ts            # formato de entrada (payload da LL2)
    ├── launch.dto.ts           # formato de saída (o que o front recebe)
    └── launch.mapper.ts        # conversão LL2 → DTO
```

## Arquitetura

O código é dividido em camadas, e cada uma só conversa com a seguinte. Por exemplo, quando o front pede `GET /api/launches/upcoming?limit=25&offset=0`:

1. Os **middlewares** rodam primeiro: o `logger` registra a requisição no console, e o `cors` libera o acesso vindo do front.
2. A **rota** lê `limit` e `offset` e confere se são válidos. Se não forem, responde 400 e para por aqui.
3. O **service** sabe o que buscar na LL2: a lista `upcoming`, ordenada por data e filtrada pela SpaceX, com esse `offset` e `limit`.
4. O **cache** verifica se essa página já foi buscada há pouco tempo. Se foi, devolve o resultado guardado e pula os passos 5 e 6.
5. O **`ll2Client`** faz a requisição à LL2 e transforma falhas em erros HTTP (502 ou 503).
6. Na volta, o **mapper** reduz cada lançamento da LL2 aos campos que o front usa. O resultado já convertido é guardado no cache.
7. O service monta a resposta `{ count, results }`, que sai em JSON.

```
Requisição → middlewares → rota → service → cache → ll2Client → LL2
                                    ↑          │ (se não estiver em cache)
Resposta JSON ←─────────────────────┴─ mapper ←┘
```

Se algo falhar em qualquer passo, o erro sobe até o tratamento central de erros (seção 6), que responde em JSON.

### 1. Rotas

As rotas ([launches.routes.ts](src/features/launches/launches.routes.ts)) só leem e validam os parâmetros. Um `limit` ou `offset` inválido vira um erro 400 com uma mensagem explicativa. Toda a lógica fica no service.

### 2. Service

O service ([launches.service.ts](src/features/launches/launches.service.ts)) obtém as quatro informações a partir de apenas duas listas da LL2:

| Informação           | Endpoint da LL2       | Parâmetros                                  |
| -------------------- | --------------------- | ------------------------------------------- |
| Próximos lançamentos | `/launches/upcoming/` | `ordering=net`, `hide_recent_previous=true` |
| Lançamentos passados | `/launches/previous/` | `ordering=-net`                             |
| Próximo lançamento   | `/launches/upcoming/` | o mesmo, com `limit=1`                      |
| Último lançamento    | `/launches/previous/` | o mesmo, com `limit=1`                      |

Todas as chamadas também enviam `lsp__name=SpaceX` para filtrar apenas por lançamentos da SpaceX.

`hide_recent_previous=true` existe porque a LL2 inclui em `upcoming` os lançamentos das últimas 24 horas. Sem esse parâmetro, o "próximo lançamento" poderia ser um que já aconteceu.

**Paginação:** cada página pedida pelo front é repassada à LL2 com o mesmo `offset` e `limit`. Uma página nova gera uma requisição nova à LL2. A resposta traz só o total (`count`, vindo da LL2) e os lançamentos da página.

### 3. Cache

O cache ([lib/cache.ts](src/lib/cache.ts)) fica em memória. Cada página é guardada separadamente, com a chave `offset:limit`, por `LAUNCHES_CACHE_TTL_SECONDS`. O `createCachedLoader` envolve a função que chama a LL2 e:

- **reaproveita o resultado** enquanto o TTL não vence, então pedir de novo a mesma página não chama a LL2;
- **deduplica requisições simultâneas**: se várias requisições chegam com o cache vazio, a LL2 é chamada uma única vez;
- **serve o último dado conhecido** se a atualização falhar (LL2 fora do ar ou limite atingido). Um dado um pouco desatualizado é melhor do que um erro. Só há erro quando nunca houve uma resposta de sucesso.

O cache é guardado já no formato de saída (DTO), então ocupa só o necessário.

### 4. Cliente da LL2

O cliente ([lib/ll2Client.ts](src/lib/ll2Client.ts)) concentra a comunicação com a LL2:

- monta a URL com os parâmetros;
- envia `Authorization: Token ...` quando há token configurado;
- desiste depois de 10 segundos (`AbortSignal.timeout`);
- converte falhas em `HTTPException`: 429 e falhas de rede viram 503, outros erros viram 502.

### 5. Mapper

O mapper ([launch.mapper.ts](src/features/launches/launch.mapper.ts)) converte o lançamento da LL2 para o contrato da API. Mapear em vez de repassar a resposta da LL2 tem duas vantagens:

- A resposta da LL2 é muito grande, e o front recebe só os campos que usa.
- Se a LL2 mudar, só o mapper e `ll2.types.ts` precisam mudar.

O contrato de saída ([launch.dto.ts](src/features/launches/launch.dto.ts)) espelha o `dto.ts` do front. Se um mudar, o outro precisa mudar junto.

### 6. Tratamento de erros

O `onError` em [src/index.ts](src/index.ts) recebe toda exceção lançada nas rotas e no service:

- **Erros esperados**, lançados como `HTTPException` (validação, falhas da LL2), são repassados com o status e a mensagem originais.
- **Erros inesperados** são logados no servidor e respondem 500 com uma mensagem genérica, para não expor detalhes internos.

Rotas inexistentes respondem 404 em JSON, em vez do texto puro padrão do Hono.
