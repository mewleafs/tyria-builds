// When each trait does what it does, for the ones that don't need anything special of the build: those are in `NEEDS`
// (src/boons.ts). Written by hand from the game's own descriptions, because the API doesn't say it.

import type { Pair } from './i18n.ts'

/** Things that happen while playing, as they read after a trait's name. */
export const EVENTS = {
  aegisEnd: ['cuando termina tu égida', 'when your aegis ends'],
  ambush: ['con las habilidades de emboscada', 'with ambush skills'],
  amalgam: ['con las habilidades de amalgama', 'with amalgam skills'],
  ammo: ['al gastar munición', 'when you spend ammunition'],
  arcane: ['con las habilidades arcanas', 'with arcane skills'],
  artifact: ['al usar un artefacto', 'when you use an artifact'],
  attune: ['al cambiar de sintonía', 'when you change attunement'],
  attuneOne: ['al sintonizar un solo elemento con las dos manos', 'when you fully attune to one element'],
  avatar: ['con las habilidades de avatar celestial', 'with Celestial Avatar skills'],
  barrier: ['al dar barrera', 'when you grant barrier'],
  beast: ['con la habilidad de bestia de tu mascota (F2)', 'with your pet\'s Beast skill (F2)'],
  behind: ['al golpear por la espalda o el flanco', 'when you strike from behind or the side'],
  bladesong: ['con los cánticos de los filos', 'with bladesongs'],
  berserker: ['con las habilidades de berserker', 'with berserker skills'],
  blight: ['al consumir plaga', 'when you consume blight'],
  blinding: ['al cegar a un enemigo', 'when you blind a foe'],
  block: ['al bloquear un ataque', 'when you block an attack'],
  boonToAlly: ['al dar una bendición a un aliado', 'when you give an ally a boon'],
  burning: ['al causar quemadura', 'when you inflict burning'],
  burst: ['con la habilidad de estallido', 'with burst skills'],
  chant: ['con los cánticos', 'with chants'],
  cleanse: ['al quitarte condiciones', 'when you remove conditions from yourself'],
  clones: ['por cada clon que destrozas', 'for each clone you shatter'],
  combat: ['cada pocos segundos en combate', 'every few seconds in combat'],
  condition: ['al causar una condición', 'when you inflict a condition'],
  conditioned: ['al sufrir ciertas condiciones', 'when you suffer certain conditions'],
  critByDay: ['de día, con los golpes críticos', 'during the day, on critical hits'],
  critByNight: ['de noche, con los golpes críticos', 'during the night, on critical hits'],
  crit: ['con los golpes críticos', 'on critical hits'],
  critTaken: ['al recibir un golpe crítico', 'when you are struck by a critical hit'],
  disabled: ['cuando te inhabilitan', 'when you are disabled'],
  dismount: ['al desmontar', 'when you dismount'],
  dodge: ['al esquivar', 'when you dodge'],
  dragonSlash: ['con Tajo dracónico', 'with Dragon Slash'],
  dualAttack: ['con los ataques dobles', 'with dual attacks'],
  energy: ['con las habilidades que gastan energía', 'with skills that cost energy'],
  evade: ['al evadir un ataque', 'when you evade an attack'],
  explosion: ['al golpear con una explosión', 'when you hit with an explosion'],
  familiar: ['con la habilidad del familiar', 'with your familiar\'s skill'],
  firstHit: ['con el primer golpe del combate', 'with your first strike in combat'],
  flow: ['al convertir fluidez en cargas', 'when you turn flow into charges'],
  heat: ['por encima del 100 % de calor', 'while above 100% heat'],
  hit: ['al golpear', 'when you strike'],
  illusionCrit: ['con los golpes críticos de tus ilusiones', 'on your illusions\' critical hits'],
  illusion: ['al crear una ilusión', 'when you create an illusion'],
  immobilizing: ['al inmovilizar a un enemigo', 'when you immobilize a foe'],
  initiative: ['al gastar iniciativa', 'when you spend initiative'],
  interrupt: ['al interrumpir a un enemigo', 'when you interrupt a foe'],
  kill: ['al matar', 'when you kill'],
  legend: ['al invocar una leyenda', 'when you invoke a legend'],
  legendSkill: ['con las habilidades de postura legendaria', 'with legendary stance skills'],
  lowFoe: ['al golpear a un enemigo con poca salud', 'when you strike a foe at low health'],
  lowHealth: ['al recibir un golpe con poca salud', 'when struck while at low health'],
  luxon: ['con las habilidades luxon', 'with Luxon skills'],
  malice: ['al llegar al máximo de malicia', 'at maximum malice'],
  manyConditions: ['al golpear a un enemigo con varias condiciones distintas', 'when you strike a foe with several different conditions'],
  markLost: ['si muere tu objetivo marcado', 'if your marked target dies'],
  mech: ['con los ataques del mech', 'with your mech\'s attacks'],
  minionDown: ['cuando caes tú o uno de tus esbirros', 'when you or one of your minions is downed'],
  morph: ['con las habilidades de transformación', 'with morph skills'],
  overheat: ['al sobrecalentarte', 'when you overheat'],
  overload: ['con las sobrecargas', 'with overloads'],
  pages: ['al ganar páginas', 'when you gain pages'],
  passive: ['siempre activo', 'always on'],
  petSwap: ['al cambiar de mascota', 'when you swap pets'],
  physical: ['con las habilidades físicas', 'with physical skills'],
  radiant: ['al equipar un arma radiante', 'when you equip a radiant weapon'],
  revive: ['al reanimar a un aliado', 'when you revive an ally'],
  shadowstepOrDeception: ['con un paso sombrío o una habilidad de engaño', 'when you shadowstep or use a deception skill'],
  shadowstep: ['con un paso sombrío o al moverte con una habilidad', 'when you shadowstep or use a movement skill'],
  shatter: ['con las habilidades de destrozo', 'with Shatter skills'],
  shroudFour: ['con la cuarta habilidad del sudario', 'with the fourth shroud skill'],
  shroudOne: ['con la primera habilidad del sudario', 'with the first shroud skill'],
  shroudTwo: ['con la segunda habilidad del sudario', 'with the second shroud skill'],
  soldier: ['con Concentración de soldado', 'with Soldier\'s Focus'],
  spirit: ['al invocar un espíritu', 'when you summon a spirit'],
  stealth: ['al entrar en sigilo o salir de él', 'when you enter or leave stealth'],
  stealthAttack: ['con los ataques sigilosos', 'with stealth attacks'],
  stolen: ['al usar una habilidad robada', 'when you use a stolen skill'],
  swap: ['al cambiar de arma', 'when you swap weapons'],
  swapTo: ['al cambiar a esa arma en combate', 'when you swap to that weapon in combat'],
  toolbelt: ['con las habilidades del cinturón de herramientas', 'with tool belt skills'],
  tome: ['con las habilidades de los tomos', 'with tome skills'],
  unleash: ['al desatarte', 'when you unleash'],
  upkeep: ['con un mantenimiento de energía alto', 'while your energy upkeep is high'],
  virtue: ['al activar una virtud', 'when you activate a virtue'],
  virtueEffect: ['con los efectos de las virtudes', 'with the effects of your virtues'],
} satisfies Record<string, Pair>
export type Event = keyof typeof EVENTS

/** What triggers a trait: something that happens, one of the profession's keys, or these skills. */
export interface When {
  on?: Event[]
  key?: string[]
  skills?: number[]
  /** For one of the things that it gives, when each has its own. */
  only?: Record<string, When>
}

const on = (...events: Event[]): When => ({ on: events })
const key = (...keys: string[]): When => ({ key: keys })
const skills = (...ids: number[]): When => ({ skills: ids })

const [FIRE, WATER, AIR, EARTH] = [5492, 5493, 5494, 5495]
/** Every skill that enters a shroud. */
const SHROUD_IDS = [10574, 30792, 62567, 77238, 44663, 54870]
const SHROUD = skills(...SHROUD_IDS)
const BERSERK = skills(30435)
const BEAST = on('beast')
const PHOTON_FORGE = skills(42938)

/** By trait, for what it gives and inflicts. The ones left out need something of the build, or their facts already name the skill. */
export const WHEN: Record<number, When> = {
  // Elementalist
  222: skills(AIR), 238: on('dodge'), 279: skills(EARTH), 296: on('crit'), 325: skills(FIRE), 335: on('conditioned'), 2177: on('dualAttack'),
  214: on('crit'), 224: skills(AIR), 229: { only: { Resistance: skills(AIR) } }, 263: on('arcane'), 265: on('revive'), 266: on('crit'),
  268: on('attune'), 281: skills(EARTH), 294: skills(FIRE), 350: skills(WATER), 1503: skills(AIR), 1510: on('burning'), 1511: on('attune'),
  1839: on('overload'), 1886: on('overload'), 1902: on('overload'), 1948: on('overload'), 1962: skills(WATER), 1986: on('lowHealth'),
  2033: on('overload'), 2061: on('dualAttack'), 2115: on('attuneOne'), 2131: on('attuneOne'), 2224: on('attune'), 2234: key('F5'),
  2249: on('evade'), 2250: on('combat'), 2335: on('familiar'), 2351: on('familiar'), 2380: on('familiar'), 2436: on('attune'),
  // Engineer
  433: on('crit'), 505: on('explosion'), 515: on('crit'), 517: on('explosion'), 2064: on('overheat'), 2279: on('mech'), 2282: on('mech'), 2383: on('amalgam'),
  445: on('dodge'), 509: on('disabled'), 525: on('explosion'), 1541: on('explosion'), 1856: on('toolbelt'), 1867: { only: { Might: on('combat'), Stability: key('F5') } },
  1892: on('explosion'), 1917: key('F5'), 1923: on('crit'), 1947: on('explosion'), 1979: on('toolbelt'), 1999: key('F1', 'F5'), 2006: on('burning'),
  2066: on('dodge'), 2091: skills(42965), 2106: PHOTON_FORGE, 2137: on('heat'), 2276: on('barrier'), 2292: key('F1', 'F2', 'F3'),
  2296: on('passive'), 2356: on('morph'), 2434: on('morph'),
  // Guardian
  578: key('F1'), 622: key('F1'), 1835: key('F1'), 1911: key('F2'), 1955: key('F1'), 2105: key('F1'), 2191: on('virtue'),
  554: on('passive'), 562: on('crit'), 563: on('aegisEnd'), 564: on('dodge'), 572: key('F1'), 577: on('burning'), 582: on('lowHealth'), 583: on('block'),
  594: on('block'), 603: on('virtue'), 604: on('virtue'), 610: key('F2'), 612: key('F3'), 625: on('disabled'), 1684: on('block'),
  1899: on('block'), 2062: on('virtue'), 2063: on('pages'), 2076: on('pages'), 2159: key('F2'), 2189: on('virtue', 'virtueEffect'), 2195: key('F2'), 2197: key('F2'),
  2199: { only: { Resistance: key('F3'), Resolution: on('shadowstep'), Protection: on('shadowstep') } },
  2210: { only: { Might: on('virtueEffect'), Fury: key('F1') } }, 2222: on('virtue'), 2330: on('radiant'), 2394: on('radiant'), 2419: on('radiant'), 2435: on('radiant'),
  // Mesmer
  685: on('interrupt'), 687: on('shatter'), 710: on('illusionCrit'), 753: on('evade'), 1690: on('shatter'), 1889: key('F2'),
  1950: { only: { Blinded: on('interrupt'), Confusion: on('blinding') } }, 2110: on('ambush'), 2202: on('crit'), 2427: skills(76746),
  667: key('F2'), 673: on('disabled'), 674: { ...on('stealth'), only: { Stealth: key('F4') } }, 675: key('F2'), 705: on('evade'), 706: on('crit'), 707: on('crit'),
  712: on('interrupt'), 723: on('illusion'), 1687: on('shatter'), 1688: on('interrupt'), 1852: key('F4'), 1913: on('shatter'), 1927: on('clones'), 1942: on('clones', 'illusion'),
  1960: on('evade'), 2005: key('F4'), 2022: on('clones', 'illusion'), 2069: on('shatter'), 2082: on('dodge'), 2098: on('shatter'),
  2150: on('dodge'), 2169: on('shatter'), 2174: on('ambush'), 2204: { ...on('bladesong'), only: { Vulnerability: on('crit') } }, 2207: key('F2'), 2212: on('bladesong'), 2215: on('block', 'dodge'), 2441: skills(76931),
  // Necromancer
  778: on('shroudFour'), 792: on('dodge'), 802: on('crit'), 813: { ...SHROUD, ...on('crit') }, 842: on('minionDown'), 875: on('shroudOne'), 899: on('lowFoe'),
  903: SHROUD, 905: on('shroudOne'), 2067: skills(40813), 2185: on('shroudTwo'),
  803: SHROUD, 839: on('kill'), 856: SHROUD, 888: SHROUD, 889: SHROUD, 913: on('shroudOne'), 915: SHROUD, 917: on('lowFoe'), 1844: on('passive'), 1922: on('cleanse'),
  1931: on('passive'), 1940: on('condition'), 2021: SHROUD, 2080: on('barrier'), 2167: on('barrier'), 2183: SHROUD, 2192: SHROUD, 2194: skills(...SHROUD_IDS, 62621), 2203: SHROUD, 2218: on('blight'),
  2405: on('spirit'),
  // Ranger
  975: BEAST, 986: on('petSwap'), 1009: on('firstHit'), 1010: on('firstHit'), 1069: on('crit'), 1701: BEAST, 1861: BEAST, 1945: BEAST, 2301: skills(63209),
  965: on('petSwap'), 1014: on('hit'), 1016: BEAST, 1055: BEAST, 1064: on('swap'), 1067: on('evade'), 1068: on('behind'), 1070: on('interrupt'), 1080: on('swap'), 1083: on('swap'),
  1086: on('conditioned'), 1090: on('dodge'), 1697: BEAST, 1700: on('evade'), 1888: on('lowHealth'), 1912: on('dodge'), 2001: on('avatar'), 2053: skills(31869),
  2056: skills(31869), 2071: BEAST, 2072: skills(42944), 2271: on('ambush'), 2274: on('hit'), 2283: on('unleash'), 2336: skills(76664), 2341: skills(76664),
  2408: BEAST,
  // Revenant
  1749: on('legend'), 1799: on('legend'), 1808: on('firstHit'), 2243: on('dodge'), 2429: skills(77371),
  1715: on('swap'), 1720: on('legend'), 1721: on('legend'), 1738: on('boonToAlly'), 1746: on('upkeep'), 1757: on('evade'), 1760: on('energy'),
  1765: on('legendSkill'), 1766: key('F2'), 1776: on('legend'), 1778: on('legend'), 1782: on('dodge'), 1786: on('combat'), 1802: on('combat'), 1810: on('legend'),
  1813: on('lowHealth'), 1823: on('legend'), 2100: { only: { Might: skills(44076) } }, 2120: on('evade'), 2154: on('crit'), 2181: on('crit', 'behind'), 2228: skills(62757),
  2255: on('dodge'), 2257: on('luxon'), 2258: skills(62757), 2259: on('dodge'), 2352: on('legend'), 2355: on('legendSkill'), 2440: skills(77371),
  // Thief
  1112: on('firstHit', 'shadowstep'), 1159: on('dodge'), 1169: { ...on('stealthAttack'), only: { Vulnerability: key('F1') } }, 1190: on('interrupt'), 1279: key('F1'),
  1284: { only: { Blinded: key('F1'), Weakness: on('stealthAttack') } }, 1292: { only: { Immobile: on('manyConditions'), Poisoned: on('immobilizing') } },
  1706: key('F1'), 2173: on('markLost'),
  1134: key('F1'), 1157: on('initiative'), 1163: key('F1'), 1170: on('stealthAttack'), 1210: on('crit'), 1215: on('stealth'), 1234: on('shadowstep'),
  1240: on('firstHit', 'shadowstep'), 1242: on('shadowstep'), 1268: on('behind'), 1277: key('F1'), 1289: on('evade'), 1290: key('F1'), 1294: on('revive'), 1295: on('evade'), 1297: key('F1'),
  1833: on('dodge'), 1887: on('dodge'), 1964: on('dodge'), 2047: on('dodge'), 2093: key('F1'), 2111: on('malice'), 2118: on('dodge'), 2146: on('stolen'),
  2172: on('markLost'), 2272: on('barrier'), 2348: key('F1'), 2350: on('artifact'), 2393: on('artifact'), 2400: key('F1'),
  // Warrior
  1316: on('burst'), 1337: on('crit'), 1372: on('burst'),
  1317: { ...on('burst'), only: { Quickness: on('lowFoe') } }, 1336: on('burst'), 1338: on('crit'), 1342: on('swap'), 1346: on('crit'), 1348: on('burst'), 1379: on('dodge'),
  1380: on('block', 'critTaken'), 1415: on('swap'), 1416: on('swap'), 1417: on('swap'), 1437: on('burst'), 1474: on('soldier'), 1480: on('burst'), 1482: on('combat'), 1488: on('conditioned'),
  1657: on('burst'), 1667: on('soldier'), 1928: BERSERK, 1977: BERSERK, 1993: BERSERK, 2002: BERSERK, 2038: { ...on('crit'), only: { Burning: on('berserker') } }, 2042: on('burst'),
  2097: skills(44165), 2153: skills(44165), 2236: on('explosion'), 2237: skills(62745), 2239: on('flow'), 2242: skills(62803), 2245: on('dragonSlash'), 2260: skills(62745),
  2261: on('flow'), 2302: on('ammo'), 2307: BERSERK, 2357: key('F4'), 2369: on('chant'),
}
