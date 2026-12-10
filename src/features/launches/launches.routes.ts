/**
 * Rotas HTTP de lançamentos, montadas em /api/launches (ver src/index.ts):
 *
 *   GET /api/launches/next                         → próximo lançamento (ou null)
 *   GET /api/launches/last                         → último lançamento (ou null)
 *   GET /api/launches/upcoming?limit=25&offset=0   → página de próximos lançamentos
 *   GET /api/launches/previous?limit=25&offset=0   → página de lançamentos passados
 *
 * As rotas só leem e validam os parâmetros da requisição; a lógica fica no service.
 */
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { launchesService, MAX_LIST_LIMIT } from './launches.service.js'

/** Tamanho de página usado quando o cliente não informa `limit`. */
const DEFAULT_LIST_LIMIT = 25

/**
 * Lê um parâmetro inteiro da query string.
 * Ausente → usa o padrão; fora do intervalo ou não inteiro → erro 400 com mensagem explicativa.
 */
function parseIntParam(
  name: string,
  raw: string | undefined,
  { fallback, min, max }: { fallback: number; min: number; max: number },
): number {
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < min || value > max) {
    const range = Number.isFinite(max) ? `entre ${min} e ${max}` : `maior ou igual a ${min}`
    // HTTPException é capturada pelo onError global e vira { error: "..." } com status 400.
    throw new HTTPException(400, { message: `"${name}" deve ser um inteiro ${range}` })
  }
  return value
}

/** Extrai e valida os parâmetros de paginação (`limit` e `offset`) da requisição. */
function parsePagination(query: (key: string) => string | undefined) {
  return {
    limit: parseIntParam('limit', query('limit'), {
      fallback: DEFAULT_LIST_LIMIT,
      min: 1,
      max: MAX_LIST_LIMIT,
    }),
    offset: parseIntParam('offset', query('offset'), { fallback: 0, min: 0, max: Infinity }),
  }
}

export const launchesRoutes = new Hono()
  // Próximo e último lançamento: sem parâmetros, devolvem um único objeto (ou null).
  .get('/next', async (c) => c.json(await launchesService.getNext()))
  .get('/last', async (c) => c.json(await launchesService.getLast()))
  // Listas paginadas: validam limit/offset e devolvem { count, results }.
  .get('/upcoming', async (c) => {
    const { offset, limit } = parsePagination((key) => c.req.query(key))
    return c.json(await launchesService.listUpcoming(offset, limit))
  })
  .get('/previous', async (c) => {
    const { offset, limit } = parsePagination((key) => c.req.query(key))
    return c.json(await launchesService.listPrevious(offset, limit))
  })
