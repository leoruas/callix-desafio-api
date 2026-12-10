/**
 * Configuração da API, lida das variáveis de ambiente.
 *
 * O arquivo .env é carregado pelo próprio Node (flag --env-file-if-exists nos
 * scripts do package.json). Aqui as variáveis são lidas uma única vez, validadas
 * e expostas já tipadas, com valores padrão para rodar sem .env.
 */

/** Lê uma variável numérica; usa o padrão se estiver ausente e falha na inicialização se for inválida. */
function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  // Falhar cedo (ao subir a API) é melhor do que descobrir o erro numa requisição.
  if (!Number.isFinite(value)) throw new Error(`Variável de ambiente ${name} inválida: "${raw}"`)
  return value
}

export const env = {
  /** Porta HTTP da API. */
  port: numberFromEnv('PORT', 3000),
  /** Origem autorizada pelo CORS (endereço do front). */
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  /** URL base da Launch Library 2; a barra final é removida para montar os caminhos sem "//". */
  ll2BaseUrl: (process.env.LL2_BASE_URL ?? 'https://ll.thespacedevs.com/2.3.0').replace(/\/$/, ''),
  /** Token opcional da LL2 (aumenta o limite de requisições). String vazia vira `undefined`. */
  ll2ApiToken: process.env.LL2_API_TOKEN || undefined,
  /** Tempo de vida do cache dos lançamentos, convertido de segundos para milissegundos. */
  launchesCacheTtlMs: numberFromEnv('LAUNCHES_CACHE_TTL_SECONDS', 600) * 1000,
} as const
