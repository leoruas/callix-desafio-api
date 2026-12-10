/**
 * Conversão do formato da LL2 (Ll2Launch) para o contrato da API (LaunchDto).
 *
 * Por que mapear em vez de repassar a resposta da LL2 como está?
 * - A resposta da LL2 é muito grande; enviamos ao front só o necessário.
 * - Isola o front de mudanças na LL2: se ela mudar, só este arquivo precisa mudar.
 */
import type { LaunchDto } from './launch.dto.js'
import type { Ll2Launch } from './ll2.types.js'

/** Copia apenas os campos do contrato, montando objetos novos (sem carregar o resto do payload). */
export function toLaunchDto(launch: Ll2Launch): LaunchDto {
  const { status, rocket, mission, pad, launch_service_provider: provider } = launch

  return {
    id: launch.id,
    name: launch.name,
    net: launch.net,
    status: {
      id: status.id,
      name: status.name,
      abbrev: status.abbrev,
      description: status.description,
    },
    image: launch.image ? { image_url: launch.image.image_url } : null,
    launch_service_provider: { id: provider.id, name: provider.name },
    rocket: {
      id: rocket.id,
      configuration: {
        id: rocket.configuration.id,
        name: rocket.configuration.name,
        full_name: rocket.configuration.full_name,
      },
    },
    // Lançamentos sem missão definida continuam válidos: mission fica null.
    mission: mission
      ? { id: mission.id, name: mission.name, description: mission.description, type: mission.type }
      : null,
    pad: {
      id: pad.id,
      name: pad.name,
      location: { id: pad.location.id, name: pad.location.name },
    },
  }
}
