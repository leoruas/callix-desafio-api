/**
 * Cache em memória para funções assíncronas ("loaders").
 *
 * Recebe uma função que busca dados (ex.: uma chamada à LL2) e devolve outra
 * função com a mesma assinatura, mas que:
 * - Reaproveita o último resultado enquanto ele tiver menos de `ttlMs` de idade.
 * - Compartilha a mesma requisição entre chamadas simultâneas: se 10 requisições
 *   chegam ao mesmo tempo com o cache vazio, a LL2 é chamada só uma vez.
 * - Em caso de falha ao atualizar, devolve o último valor conhecido (mesmo vencido),
 *   para a API continuar respondendo se a LL2 cair ou bloquear por rate limit.
 */
export function createCachedLoader<T>(loader: () => Promise<T>, ttlMs: number): () => Promise<T> {
  // Último valor obtido com sucesso e o momento em que foi buscado.
  let cached: { value: T; fetchedAt: number } | undefined
  // Busca em andamento, se houver; serve para deduplicar chamadas simultâneas.
  let inFlight: Promise<T> | undefined

  return async () => {
    // 1. Cache ainda válido: responde imediatamente, sem chamar o loader.
    if (cached && Date.now() - cached.fetchedAt < ttlMs) return cached.value
    // 2. Já existe uma busca em andamento: espera por ela em vez de iniciar outra.
    if (inFlight) return inFlight

    // 3. Cache vazio ou vencido: inicia uma nova busca.
    inFlight = (async () => {
      try {
        const value = await loader()
        // Sucesso: guarda o valor e o horário para os próximos acessos.
        cached = { value, fetchedAt: Date.now() }
        return value
      } catch (error) {
        // Falha, mas há um valor antigo: melhor dado um pouco desatualizado do que erro.
        if (cached) {
          console.warn('[cache] falha ao atualizar, servindo dado antigo:', (error as Error).message)
          return cached.value
        }
        // Falha sem nenhum valor guardado: propaga o erro (vira resposta de erro na API).
        throw error
      } finally {
        // Terminada a busca (com sucesso ou não), libera para a próxima.
        inFlight = undefined
      }
    })()

    return inFlight
  }
}
