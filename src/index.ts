/// <reference types="node" />
/**
 * Ponto de entrada da API.
 *
 * Fluxo de uma requisição:
 *   1. O servidor Node (@hono/node-server) recebe a requisição e repassa ao app Hono.
 *   2. Os middlewares globais rodam: `logger` (log de entrada/saída) e `cors`.
 *   3. O Hono encontra a rota correspondente (ex.: /api/launches/next) e executa o handler.
 *   4. O handler chama o service, que busca os dados na Launch Library 2 (com cache).
 *   5. A resposta volta em JSON. Se algo der errado, `onError` padroniza o erro em JSON.
 */
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { logger } from 'hono/logger'
import { env } from './config/env.js'
import { launchesRoutes } from './features/launches/launches.routes.js'

// Todas as rotas ficam sob o prefixo /api (o front usa VITE_API_BASE_URL=http://localhost:3000/api).
const app = new Hono().basePath('/api')

// Middlewares globais: rodam antes de qualquer rota.
// logger: imprime no console o método, a rota, o status e o tempo de cada requisição.
app.use(logger())
// cors: permite que o front (outra origem, ex.: http://localhost:5173) chame a API pelo navegador.
app.use(cors({ origin: env.corsOrigin }))

// Rota simples para verificar se a API está no ar.
app.get('/health', (c) => c.json({ status: 'ok' }))

// Monta as rotas de lançamentos em /api/launches (next, last, upcoming, previous).
app.route('/launches', launchesRoutes)

// Rota inexistente: responde 404 em JSON (por padrão o Hono responderia texto puro).
app.notFound((c) => c.json({ error: 'Not Found' }, 404))

// Tratamento central de erros: qualquer exceção lançada nas rotas/services chega aqui.
app.onError((err, c) => {
  // Erros esperados (validação, falha da LL2...) são lançados como HTTPException,
  // já com o status e a mensagem certos: basta repassá-los ao cliente.
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status)
  }
  // Erros inesperados: loga o detalhe no servidor e devolve uma mensagem genérica,
  // para não expor detalhes internos ao cliente.
  console.error(err)
  return c.json({ error: 'Internal Server Error' }, 500)
})

// Sobe o servidor HTTP do Node, entregando cada requisição para `app.fetch`.
// No Vercel isso não é necessário: a plataforma usa o `export default app` abaixo
// como handler (a variável VERCEL é definida automaticamente lá).
if (!process.env.VERCEL) {
  serve({ fetch: app.fetch, port: env.port }, (info) => {
    console.log(`API rodando em http://localhost:${info.port}/api`)
  })
}

// Exportado para permitir testes com `app.request()` sem precisar de um servidor real.
export default app
