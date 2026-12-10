/**
 * Regras de negócio dos lançamentos da SpaceX.
 *
 * As quatro informações pedidas saem de apenas duas listas da LL2:
 * - Próximos lançamentos: /launches/upcoming/ em ordem crescente de data.
 * - Lançamentos passados: /launches/previous/ em ordem decrescente de data.
 * - Próximo lançamento: o primeiro item da lista de próximos.
 * - Último lançamento: o primeiro item da lista de passados.
 *
 * Paginação:
 * Cada página pedida pelo front (ex.: offset=25, limit=25) é repassada à LL2 com o
 * mesmo offset e limit, ou seja, uma página nova = uma requisição à LL2.
 * O resultado de cada página fica em cache por um tempo (LAUNCHES_CACHE_TTL_SECONDS),
 * para que pedir de novo a mesma página não gere outra chamada.
 */
import { env } from '../../config/env.js'
import { createCachedLoader } from '../../lib/cache.js'
import { ll2Get } from '../../lib/ll2Client.js'
import type { LaunchDto, PaginatedDto } from './launch.dto.js'
import { toLaunchDto } from './launch.mapper.js'
import type { Ll2Launch, Ll2Paginated } from './ll2.types.js'

/** Maior `limit` aceito por requisição (o mesmo máximo que a LL2 aceita). */
export const MAX_LIST_LIMIT = 100

/** Uma página já convertida para o formato do front, com o total de itens da lista. */
interface LaunchWindow {
  count: number
  launches: LaunchDto[]
}

/**
 * Uma lista da LL2 (upcoming ou previous): endpoint, parâmetros fixos e o cache
 * de suas páginas (chave "offset:limit" → loader com cache).
 */
interface ListSource {
  path: string
  params: Record<string, string | boolean>
  pages: Map<string, () => Promise<LaunchWindow>>
}

function createSource(path: string, params: ListSource['params']): ListSource {
  return { path, params, pages: new Map() }
}

// Próximos lançamentos: do mais cedo para o mais tarde.
// `hide_recent_previous` remove os que aconteceram nas últimas 24h (a LL2 os inclui
// por padrão em upcoming), garantindo que o "próximo" seja de fato futuro.
const upcoming = createSource('/launches/upcoming/', { ordering: 'net', hide_recent_previous: true })
// Lançamentos passados: do mais recente para o mais antigo.
const previous = createSource('/launches/previous/', { ordering: '-net' })

/**
 * Devolve a página [offset, offset + limit) de uma lista, buscando na LL2 só quando
 * essa página não está em cache. O loader de cada página é criado na primeira vez
 * em que ela é pedida.
 */
function loadPage(source: ListSource, offset: number, limit: number): Promise<LaunchWindow> {
  const key = `${offset}:${limit}`
  let loader = source.pages.get(key)
  if (!loader) {
    loader = createCachedLoader(async () => {
      const page = await ll2Get<Ll2Paginated<Ll2Launch>>(source.path, {
        ...source.params,
        lsp__name: 'SpaceX', // filtro do desafio: só lançamentos da SpaceX
        limit,
        offset,
      })
      // Converte para o contrato do front já aqui, para o cache guardar só o necessário.
      return { count: page.count, launches: page.results.map(toLaunchDto) }
    }, env.launchesCacheTtlMs)
    source.pages.set(key, loader)
  }
  return loader()
}

/** Monta a resposta paginada: o total da lista e os lançamentos da página pedida. */
async function listPage(
  source: ListSource,
  offset: number,
  limit: number,
): Promise<PaginatedDto<LaunchDto>> {
  const { count, launches } = await loadPage(source, offset, limit)
  return { count, results: launches }
}

/** Operações usadas pelas rotas (launches.routes.ts). */
export const launchesService = {
  /** Próximo lançamento: primeiro item da lista de próximos (ou null se não houver). */
  async getNext(): Promise<LaunchDto | null> {
    return (await loadPage(upcoming, 0, 1)).launches[0] ?? null
  },

  /** Último lançamento: primeiro item da lista de passados (ou null se não houver). */
  async getLast(): Promise<LaunchDto | null> {
    return (await loadPage(previous, 0, 1)).launches[0] ?? null
  },

  /** Página de próximos lançamentos. */
  listUpcoming(offset: number, limit: number): Promise<PaginatedDto<LaunchDto>> {
    return listPage(upcoming, offset, limit)
  },

  /** Página de lançamentos passados. */
  listPrevious(offset: number, limit: number): Promise<PaginatedDto<LaunchDto>> {
    return listPage(previous, offset, limit)
  },
}
