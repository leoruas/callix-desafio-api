/**
 * Contrato de resposta da API: o formato que o front recebe.
 *
 * Espelha callix-desafio-front/src/features/launches/api/dto.ts. Mantém os nomes
 * de campo da LL2 (snake_case), então o formato é próximo ao da LL2 e o mapper
 * só precisa copiar os campos. Se mudar algo aqui, atualize também o dto do front.
 */

/** Situação do lançamento (Go, TBD, Success, Failure...). */
export interface LaunchStatusDto {
  id: number
  name: string
  abbrev: string
  description?: string
}

/** Um lançamento, já reduzido aos campos que o front usa. */
export interface LaunchDto {
  id: string
  name: string
  /** Data/hora prevista ou efetiva (ISO 8601). */
  net: string
  status: LaunchStatusDto
  image: { image_url: string } | null
  launch_service_provider: { id: number; name: string }
  rocket: { id: number; configuration: { id: number; name: string; full_name?: string } }
  mission: { id: number; name: string; description: string | null; type?: string } | null
  pad: { id: number; name: string; location: { id: number; name: string } }
}

/** Resposta paginada das listas (upcoming/previous). */
export interface PaginatedDto<T> {
  /** Total de lançamentos disponíveis na lista. */
  count: number
  /** Lançamentos desta página. */
  results: T[]
}
