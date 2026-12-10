/**
 * Tipos do payload da Launch Library 2 (versão 2.3.0, modo padrão).
 *
 * Descrevem só os campos que esta API usa; a LL2 devolve muitos outros, que são
 * ignorados. Estes tipos representam o formato "de entrada" (o que vem da LL2);
 * o formato "de saída" (o que o front recebe) fica em launch.dto.ts.
 */

/** Um lançamento como a LL2 o devolve. */
export interface Ll2Launch {
  /** UUID do lançamento. */
  id: string
  /** Nome no formato "Foguete | Missão", ex.: "Falcon 9 Block 5 | Starlink Group 15-21". */
  name: string
  /** "No Earlier Than": data/hora prevista (ou efetiva) do lançamento, ISO 8601. */
  net: string
  /** Situação do lançamento, ex.: { abbrev: 'Go' }, { abbrev: 'Success' }. */
  status: { id: number; name: string; abbrev: string; description?: string }
  /** Imagem ilustrativa (objeto na 2.3.0; pode faltar). */
  image: { image_url: string } | null
  /** Empresa responsável pelo lançamento (aqui, sempre SpaceX por causa do filtro). */
  launch_service_provider: { id: number; name: string }
  /** Foguete utilizado; `configuration` traz o modelo. */
  rocket: { id: number; configuration: { id: number; name: string; full_name?: string } }
  /** Missão/carga útil; pode não existir em lançamentos sem missão definida. */
  mission: {
    id: number
    name: string
    description: string | null
    type?: string
  } | null
  /** Plataforma de lançamento e sua localização. */
  pad: { id: number; name: string; location: { id: number; name: string } }
}

/** Envelope de paginação padrão da LL2 (estilo Django REST Framework). */
export interface Ll2Paginated<T> {
  /** Total de itens que atendem ao filtro (não só os desta página). */
  count: number
  /** URL da próxima página na LL2, ou null. */
  next: string | null
  /** URL da página anterior na LL2, ou null. */
  previous: string | null
  /** Itens desta página. */
  results: T[]
}
