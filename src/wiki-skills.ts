// Skills that ArenaNet's data leaves out. Names and descriptions come from the Spanish wiki
// (wiki-es.guildwars2.com, read on 2026-12-28), which copies them from the game. Their
// official icons load from there too: ArenaNet's image server gives none for them.

import type { Skill } from './game.ts'

/** The five skills of each set, by the skill that opens it. The icon is only the wiki's folder. */
const SETS: Record<number, [name: string, icon: string, description: string][]> = {
  // Firebrand: the three tomes.
  44364: [
    ['Capítulo 1: Hechizo abrasador', 'd/dc', 'Tomo. Espoleado por las historias de desolación en Istan, generas una enorme concentración de calor ante ti.'],
    ['Capítulo 2: Estallido calcinante', 'e/e7', 'Tomo. Haces arder el aire a tu alrededor en un estallido creciente.'],
    ['Capítulo 3: Intensa reprimenda', '2/2e', 'Tomo. Invocas un vórtice caliente para que tus enemigos se desplomen a la vez.'],
    ['Capítulo 4: Tierra quemada', 'e/ee', 'Tomo. Detallas el sufrimiento infligido a sangre y fuego durante la ocupación de Vabbi.'],
    ['Epílogo: Las cenizas de los justos', 'd/d3', 'Tomo. Evocas los recuerdos de los héroes caídos, lo que otorga ardientes filos de la justicia a los aliados.'],
  ],
  41780: [
    ['Capítulo 1: Flor del desierto', '7/77', 'Tomo. Las historias de flores en el desierto crean una onda de curación para tus aliados.'],
    ['Capítulo 2: Recuperación Radiante', 'e/e7', 'Tomo. Liberas magia de las páginas que detallan la reconstrucción de Vabbi, lo que elimina las condiciones de los aliados cercanos. Estos se curan con cada condición eliminada.'],
    ['Capítulo 3: Sol celeste', '0/04', 'Tomo. Inspirado por innumerables poemas que describen los reconfortantes poderes del sol reflejado en el agua, otorgas bendiciones a los aliados.'],
    ['Capítulo 4: Río reluciente', '7/7d', 'Tomo. Liberas un torrente de páginas que describen el ciclo del agua del río Elon. Cura a los aliados y les otorga celeridad.'],
    ['Epílogo: Oasis eterno', 'c/c3', 'Tomo. Purificas a tus aliados con las aguas de Amnoon y aumentas la curación que reciben.'],
  ],
  42259: [
    ['Capítulo 1: Carga inquebrantable', '1/15', 'Tomo. Enardecido por relatos de míticas cargas de los Lanceros del Sol, instruyes y motivas a los aliados ante ti.'],
    ['Capítulo 2: Osado desafío', '4/4d', 'Tomo. Mientras las historias hablan de Turai, incitas a tus enemigos lanzando un provocador desafío.'],
    ['Capítulo 3: Baluarte valiente', 'f/fb', 'Tomo. Manifiesta la brillante pureza del sol del desierto, lo que refleja los misiles enemigos.'],
    ['Capítulo 4: Resistencia incondicional', '1/1a', 'Tomo. Relata la resistencia de los fieles elonianos frente a Palawa Joko, lo que otorga resistencia a tus aliados.'],
    ['Epílogo: Líneas intactas', '6/63', 'Tomo. Rememorando el recuerdo de héroes pasados, encantas a los aliados cercanos con defensas formidables.'],
  ],
  // Bladesworn: the gunsaber and Dragon Trigger.
  62745: [
    ['Corte veloz', 'b/b6', 'Cadena. Das un tajo a tu enemigo y, a continuación, realizas un disparo a distancia.\nLos enemigos alcanzados por el ataque inicial sufren menos daño del disparo adicional.'],
    ['Fuego floreciente', 'c/c1', 'Das un tajo con el arma y disparas un proyectil tipo granada que se hace pedazos al impactar, liberando una ráfaga de explosiones.'],
    ['Tajo artillero', 'e/e4', 'Consumes todas las cargas para disparar un único proyectil con tu espada que explota contra el primer enemigo alcanzado. Inflige daño de bonificación y aplica diferentes efectos en función de la cantidad de cargas consumidas.'],
    ['Activación ciclónica', '1/15', 'Giras y bloqueas los proyectiles enemigos. Golpeas a todos los enemigos a distancia cuerpo a cuerpo y luego disparas a los enemigos que no estén a distancia cuerpo a cuerpo.'],
    ['Romper el paso', '8/8a', 'Embistes hacia delante con fuerza explosiva, dañando a los enemigos en tu posición inicial.'],
  ],
  62803: [
    ['Tajo dracónico (fuerza)', 'c/c5', 'Estallido. Das un tajo a los enemigos en un arco frente a ti y finalizas Activación dracónica. Este ataque consume todas las cargas para infligir más daño.'],
    ['Tajo dracónico (potenciación)', 'c/c9', 'Estallido. Arremetes hacia delante mientras das tajos a todos los enemigos en una línea y finalizas Activación dracónica. Este ataque consume todas las cargas para infligir más daño.'],
    ['Tajo dracónico (alcance)', 'a/a2', 'Estallido. Das un tajo para crear un filo de aire que golpea a los enemigos en una línea frente a ti y finalizas Activación dracónica. Este ataque consume todas las cargas para infligir más daño.'],
    ['Guardia de activación', '9/9d', 'Ganas égida.\nEmplear esta habilidad no finaliza Activación dracónica.'],
    ['Paso titilante', '1/14', 'Te teletransportas una pequeña distancia a una ubicación.\nEmplear esta habilidad no finaliza Activación dracónica.'],
  ],
  // The asura's battle suit.
  12325: [
    ['Puñetazo', 'd/dd', 'Das un puñetazo.'],
    ['Lanzar puño', '6/62', 'Lanzas el puño del traje de protección química al enemigo.'],
    ['Puños ametralladores', '5/56', 'Disparas una salva de misiles al objetivo enemigo.'],
    ['Asalto rotatorio', 'a/a7', 'Haces girar la parte superior del traje de protección química y rechazas a los enemigos.'],
    ['Autorrepararse', 'f/f8', 'Activas el mecanismo de autorreparación del traje de protección química y te cura de forma constante hasta alcanzar el umbral.'],
  ],
}

/** The wiki names each file after its skill, with a hyphen for the colon. */
const iconUrl = (folder: string, name: string) =>
  `https://wiki-es.guildwars2.com/images/${folder}/${encodeURIComponent(name.replace(':', '-').replaceAll(' ', '_'))}.png`

/** The skills that `opener` leads to, if the data lacks them. Their IDs are ours, so they are negative. */
export const wikiSkills = (opener: number): Skill[] =>
  (SETS[opener] ?? []).map(([name, folder, description], i) => ({
    id: -(opener * 10 + i + 1), name, description, icon: iconUrl(folder, name),
  }))
