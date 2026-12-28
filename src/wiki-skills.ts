// Skills that ArenaNet's data leaves out. Names and descriptions come from the wiki of each language
// (wiki-es.guildwars2.com and wiki.guildwars2.com, read on 2026-12-28), which copy them from the game. Their
// official icons load from the Spanish one: ArenaNet's image server gives none for them.

import type { Skill } from './game.ts'
import { say, type Pair } from './i18n.ts'

/** The five skills of each set, by the skill that opens it. The icon is only the wiki's folder. */
const SETS: Record<number, { icon: string; name: Pair; description: Pair }[]> = {
  // Firebrand: the three tomes.
  44364: [
    {
      icon: 'd/dc',
      name: ['Capítulo 1: Hechizo abrasador', 'Chapter 1: Searing Spell'],
      description: [
        'Tomo. Espoleado por las historias de desolación en Istan, generas una enorme concentración de calor ante ti.',
        'Tome. Fueled by tales of the desolation in Istan, incite a great swelling of heat before you.',
      ],
    },
    {
      icon: 'e/e7',
      name: ['Capítulo 2: Estallido calcinante', 'Chapter 2: Igniting Burst'],
      description: [
        'Tomo. Haces arder el aire a tu alrededor en un estallido creciente.',
        'Tome. Ignite the air around you in an expanding burst.',
      ],
    },
    {
      icon: '2/2e',
      name: ['Capítulo 3: Intensa reprimenda', 'Chapter 3: Heated Rebuke'],
      description: [
        'Tomo. Invocas un vórtice caliente para que tus enemigos se desplomen a la vez.',
        'Tome. Call forth a heated vortex to collapse your enemies together.',
      ],
    },
    {
      icon: 'e/ee',
      name: ['Capítulo 4: Tierra quemada', 'Chapter 4: Scorched Aftermath'],
      description: [
        'Tomo. Detallas el sufrimiento infligido a sangre y fuego durante la ocupación de Vabbi.',
        "Tome. Detail the suffering in fire and blood inflicted during Vabbi's occupation.",
      ],
    },
    {
      icon: 'd/d3',
      name: ['Epílogo: Las cenizas de los justos', 'Epilogue: Ashes of the Just'],
      description: [
        'Tomo. Evocas los recuerdos de los héroes caídos, lo que otorga ardientes filos de la justicia a los aliados.',
        'Tome. Recall the memory of fallen heroes, granting allies the searing blades of justice.',
      ],
    },
  ],
  41780: [
    {
      icon: '7/77',
      name: ['Capítulo 1: Flor del desierto', 'Chapter 1: Desert Bloom'],
      description: [
        'Tomo. Las historias de flores en el desierto crean una onda de curación para tus aliados.',
        'Tome. Tales of desert blooms create a wave of healing for your allies.',
      ],
    },
    {
      icon: 'e/e7',
      name: ['Capítulo 2: Recuperación Radiante', 'Chapter 2: Radiant Recovery'],
      description: [
        'Tomo. Liberas magia de las páginas que detallan la reconstrucción de Vabbi, lo que elimina las condiciones de los aliados cercanos. Estos se curan con cada condición eliminada.',
        'Tome. Release magic from pages detailing the rebuilding of Vabbi, cleansing conditions on nearby allies. Allies are healed for each condition removed.',
      ],
    },
    {
      icon: '0/04',
      name: ['Capítulo 3: Sol celeste', 'Chapter 3: Azure Sun'],
      description: [
        'Tomo. Inspirado por innumerables poemas que describen los reconfortantes poderes del sol reflejado en el agua, otorgas bendiciones a los aliados.',
        'Tome. Inspired by countless poems describing the comforting powers of the water-reflected sun, grant boons to allies.',
      ],
    },
    {
      icon: '7/7d',
      name: ['Capítulo 4: Río reluciente', 'Chapter 4: Shining River'],
      description: [
        'Tomo. Liberas un torrente de páginas que describen el ciclo del agua del río Elon. Cura a los aliados y les otorga celeridad.',
        'Tome. Release a torrent of pages describing the water cycle of the Elon River. Heal allies and grant them swiftness.',
      ],
    },
    {
      icon: 'c/c3',
      name: ['Epílogo: Oasis eterno', 'Epilogue: Eternal Oasis'],
      description: [
        'Tomo. Purificas a tus aliados con las aguas de Amnoon y aumentas la curación que reciben.',
        'Tome. Purify your allies with the waters of Amnoon and increase the healing they receive.',
      ],
    },
  ],
  42259: [
    {
      icon: '1/15',
      name: ['Capítulo 1: Carga inquebrantable', 'Chapter 1: Unflinching Charge'],
      description: [
        'Tomo. Enardecido por relatos de míticas cargas de los Lanceros del Sol, instruyes y motivas a los aliados ante ti.',
        'Tome. Roused by tales of mythical Sunspear charges, ground and motivate allies before you.',
      ],
    },
    {
      icon: '4/4d',
      name: ['Capítulo 2: Osado desafío', 'Chapter 2: Daring Challenge'],
      description: [
        'Tomo. Mientras las historias hablan de Turai, incitas a tus enemigos lanzando un provocador desafío.',
        'Tome. As the tales recount of Turai, taunt your enemies by issuing an insightfully inciting challenge.',
      ],
    },
    {
      icon: 'f/fb',
      name: ['Capítulo 3: Baluarte valiente', 'Chapter 3: Valiant Bulwark'],
      description: [
        'Tomo. Manifiesta la brillante pureza del sol del desierto, lo que refleja los misiles enemigos.',
        'Tome. Manifest the shimmering purity of the desert sun, reflecting enemy missiles.',
      ],
    },
    {
      icon: '1/1a',
      name: ['Capítulo 4: Resistencia incondicional', 'Chapter 4: Stalwart Stand'],
      description: [
        'Tomo. Relata la resistencia de los fieles elonianos frente a Palawa Joko, lo que otorga resistencia a tus aliados.',
        'Tome. Recount the stand of Elonian loyalists against Palawa Joko, granting resistance to your allies.',
      ],
    },
    {
      icon: '6/63',
      name: ['Epílogo: Líneas intactas', 'Epilogue: Unbroken Lines'],
      description: [
        'Tomo. Rememorando el recuerdo de héroes pasados, encantas a los aliados cercanos con defensas formidables.',
        'Tome. Recalling the memory of heroes past, enchant nearby allies with formidable defenses.',
      ],
    },
  ],
  // Bladesworn: the gunsaber and Dragon Trigger.
  62745: [
    {
      icon: 'b/b6',
      name: ['Corte veloz', 'Swift Cut'],
      description: [
        'Cadena. Das un tajo a tu enemigo y, a continuación, realizas un disparo a distancia.\nLos enemigos alcanzados por el ataque inicial sufren menos daño del disparo adicional.',
        'Chain. Slash your foe, then fire off a ranged shot.\nFoes hit by the initial attack take less damage from the follow-up shot.',
      ],
    },
    {
      icon: 'c/c1',
      name: ['Fuego floreciente', 'Blooming Fire'],
      description: [
        'Das un tajo con el arma y disparas un proyectil tipo granada que se hace pedazos al impactar, liberando una ráfaga de explosiones.',
        'Slash with your blade and fire a grenade shell that shatters on impact, releasing a series of explosions.',
      ],
    },
    {
      icon: 'e/e4',
      name: ['Tajo artillero', 'Artillery Slash'],
      description: [
        'Consumes todas las cargas para disparar un único proyectil con tu espada que explota contra el primer enemigo alcanzado. Inflige daño de bonificación y aplica diferentes efectos en función de la cantidad de cargas consumidas.',
        'Consume all charges to launch a single shell from your sword that explodes on the first enemy hit. Deals bonus damage and applies different effects based on the amount of charges consumed.',
      ],
    },
    {
      icon: '1/15',
      name: ['Activación ciclónica', 'Cyclone Trigger'],
      description: [
        'Giras y bloqueas los proyectiles enemigos. Golpeas a todos los enemigos a distancia cuerpo a cuerpo y luego disparas a los enemigos que no estén a distancia cuerpo a cuerpo.',
        'Spin and block enemy projectiles. Strikes all foes in melee range, and then fires shots at foes out of melee range.',
      ],
    },
    {
      icon: '8/8a',
      name: ['Romper el paso', 'Break Step'],
      description: [
        'Embistes hacia delante con fuerza explosiva, dañando a los enemigos en tu posición inicial.',
        'Lunge forward with explosive force, damaging enemies at your starting position.',
      ],
    },
  ],
  62803: [
    {
      icon: 'c/c5',
      name: ['Tajo dracónico (fuerza)', 'Dragon Slash—Force'],
      description: [
        'Estallido. Das un tajo a los enemigos en un arco frente a ti y finalizas Activación dracónica. Este ataque consume todas las cargas para infligir más daño.',
        'Burst. Slash foes in front of you, ending Dragon Trigger. This attack consumes all charges to deal more damage.',
      ],
    },
    {
      icon: 'c/c9',
      name: ['Tajo dracónico (potenciación)', 'Dragon Slash—Boost'],
      description: [
        'Estallido. Arremetes hacia delante mientras das tajos a todos los enemigos en una línea y finalizas Activación dracónica. Este ataque consume todas las cargas para infligir más daño.',
        'Burst. Dash forward while slashing all foes in a line, ending Dragon Trigger. This attack consumes all charges to deal more damage.',
      ],
    },
    {
      icon: 'a/a2',
      name: ['Tajo dracónico (alcance)', 'Dragon Slash—Reach'],
      description: [
        'Estallido. Das un tajo para crear un filo de aire que golpea a los enemigos en una línea frente a ti y finalizas Activación dracónica. Este ataque consume todas las cargas para infligir más daño.',
        'Burst. Slash to create a blade of air that strikes foes in a line in front of you, ending Dragon Trigger. This attack consumes all charges to deal more damage.',
      ],
    },
    {
      icon: '9/9d',
      name: ['Guardia de activación', 'Triggerguard'],
      description: [
        'Ganas égida.\nEmplear esta habilidad no finaliza Activación dracónica.',
        'Gain aegis.\nUsing this skill will not end Dragon Trigger.',
      ],
    },
    {
      icon: '1/14',
      name: ['Paso titilante', 'Flicker Step'],
      description: [
        'Te teletransportas una pequeña distancia a una ubicación.\nEmplear esta habilidad no finaliza Activación dracónica.',
        'Blink to a location.\nUsing this skill will not end Dragon Trigger.',
      ],
    },
  ],
  // The asura's battle suit.
  12325: [
    {
      icon: 'd/dd',
      name: ['Puñetazo', 'Punch'],
      description: [
        'Das un puñetazo.',
        'Punch.',
      ],
    },
    {
      icon: '6/62',
      name: ['Lanzar puño', 'Launch Fist'],
      description: [
        'Lanzas el puño del traje de protección química al enemigo.',
        'Launch the fist of the hazmat suit at foe.',
      ],
    },
    {
      icon: '5/56',
      name: ['Puños ametralladores', 'Gatling Fists'],
      description: [
        'Disparas una salva de misiles al objetivo enemigo.',
        'Shoot a barrage of missiles at target foe.',
      ],
    },
    {
      icon: 'a/a7',
      name: ['Asalto rotatorio', 'Whirling Assault'],
      description: [
        'Haces girar la parte superior del traje de protección química y rechazas a los enemigos.',
        'Spin the upper portion of hazmat suit, knocking back foes.',
      ],
    },
    {
      icon: 'f/f8',
      name: ['Autorrepararse', 'Self-Repair'],
      description: [
        'Activas el mecanismo de autorreparación del traje de protección química y te cura de forma constante hasta alcanzar el umbral.',
        "Engage the Hazmat suit's self-repair mechanism, healing yourself at a constant rate up to the threshold.",
      ],
    },
  ],
}

/** The wiki names each file after its skill in Spanish, with a hyphen for the colon. */
const iconUrl = (folder: string, name: string) =>
  `https://wiki-es.guildwars2.com/images/${folder}/${encodeURIComponent(name.replace(':', '-').replaceAll(' ', '_'))}.png`

/** The skills that `opener` leads to, if the data lacks them. Their IDs are ours, so they are negative. */
export const wikiSkills = (opener: number): Skill[] =>
  (SETS[opener] ?? []).map(({ icon, name, description }, i) => ({
    id: -(opener * 10 + i + 1), name: say(name), description: say(description), icon: iconUrl(icon, name[0]),
  }))
