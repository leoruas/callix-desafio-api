/**
 * Cliente HTTP da Launch Library 2 (LL2).
 *
 * Centraliza tudo o que diz respeito a falar com a LL2: montagem da URL,
 * autenticação opcional, tempo limite e conversão de falhas em erros HTTP
 * que a API entende (HTTPException, tratada no `onError` de src/index.ts).
 */
import { HTTPException } from 'hono/http-exception'
import { env } from '../config/env.js'

/** Tempo máximo de espera por uma resposta da LL2. */
const REQUEST_TIMEOUT_MS = 10_000

type QueryParams = Record<string, string | number | boolean>

/** Faz um GET na LL2 e devolve o JSON da resposta já tipado como `T`. */
export async function ll2Get<T>(path: string, params: QueryParams = {}): Promise<T> {
  // 1. Monta a URL final: base configurada + caminho + parâmetros de query (filtros, paginação...).
  const url = new URL(`${env.ll2BaseUrl}${path}`)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value))

  // 2. Cabeçalhos: pede JSON e, se houver token configurado, envia no formato esperado pela LL2.
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (env.ll2ApiToken) headers.Authorization = `Token ${env.ll2ApiToken}`

  // Log de cada chamada real à LL2: útil para acompanhar o consumo do rate limit (15 req/hora).
  console.log(`[ll2] GET ${url}`)

  // 3. Faz a requisição. Erros aqui são de rede ou de timeout (a LL2 nem respondeu).
  let response: Response
  try {
    response = await fetch(url, { headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  } catch (error) {
    throw new HTTPException(503, {
      message: 'Launch Library 2 indisponível',
      cause: error,
    })
  }

  // 4. A LL2 respondeu, mas com erro.
  // 429 = limite de requisições atingido: para o cliente da nossa API, o serviço está indisponível (503).
  if (response.status === 429) {
    throw new HTTPException(503, { message: 'Limite de requisições da Launch Library 2 atingido' })
  }
  // Outros erros da LL2 viram 502 (Bad Gateway): a falha foi do serviço externo, não do cliente.
  if (!response.ok) {
    throw new HTTPException(502, {
      message: `Launch Library 2 respondeu ${response.status} ${response.statusText}`,
    })
  }

  // 5. Sucesso: devolve o corpo da resposta como JSON.
  return (await response.json()) as T
}
