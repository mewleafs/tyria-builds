// The API records we read (only the fields we use) and the files we write.

export interface Fact {
  type?: string
  text?: string
  [field: string]: unknown
}

export interface ApiSkill {
  id: number
  name: string
  description?: string
  icon?: string
  facts?: Fact[]
  traited_facts?: Fact[]
  flip_skill?: number
  toolbelt_skill?: number
  next_chain?: number
  prev_chain?: number
  bundle_skills?: number[]
  transform_skills?: number[]
  subskills?: { id: number }[]
  [field: string]: unknown
}

export interface ApiTrait {
  id: number
  name: string
  description?: string
  facts?: Fact[]
  traited_facts?: Fact[]
  skills?: ApiSkill[]
  [field: string]: unknown
}

export interface ApiSpecialization {
  id: number
  name: string
  profession: string
  elite: boolean
  minor_traits: number[]
  major_traits: number[]
  [field: string]: unknown
}

export interface ApiProfession {
  id: string
  name: string
  code: number
  icon: string
  icon_big: string
  specializations: number[]
  weapons: Record<string, { skills: { id: number; slot: string }[]; [field: string]: unknown }>
  skills: { id: number; slot: string; type: string }[]
  skills_by_palette: [palette: number, skill: number][]
}

export interface ApiLegend {
  id: string
  code: number
  swap: number
  heal: number
  elite: number
  utilities: number[]
}

export interface ApiPet {
  id: number
  name: string
  skills: { id: number }[]
  [field: string]: unknown
}

/** A playable race, with the skills that only its characters can use. */
export interface ApiRace {
  id: string
  name: string
  skills: number[]
}

export interface ApiStat {
  id: number
  name: string
  attributes: { attribute: string; multiplier: number; value: number }[]
}

export interface ApiItem {
  id: number
  name: string
  description?: string
  icon?: string
  type: string
  rarity: string
  level: number
  game_types?: string[]
  details?: {
    type?: string
    /** What a consumable does, one bonus in each line. */
    description?: string
    weight_class?: string
    defense?: number
    min_power?: number
    max_power?: number
    attribute_adjustment?: number
    stat_choices?: number[]
    infix_upgrade?: {
      id: number
      buff?: { description?: string }
      attributes: { attribute: string; modifier: number }[]
    }
    bonuses?: string[]
  }
}

export interface Raw {
  professions: ApiProfession[]
  specializations: ApiSpecialization[]
  skills: ApiSkill[]
  traits: ApiTrait[]
  legends: ApiLegend[]
  pets: ApiPet[]
  races: ApiRace[]
  stats: ApiStat[]
  items: ApiItem[]
  /** What the wiki says that some food gives, for what the API lacks. */
  dishes?: Record<number, string[]>
}

/** professions/<id>.json: everything the editor needs once a profession is picked. */
export interface ProfessionFile {
  profession: Omit<ApiProfession, 'skills_by_palette' | 'specializations'>
  /** Pairs of [palette ID, skill ID], which the game's build codes use. */
  palette: [number, number][]
  specializations: ApiSpecialization[]
  traits: ApiTrait[]
  skills: ApiSkill[]
  legends?: ApiLegend[]
  pets?: ApiPet[]
  /** Revenants can't use racial skills. */
  races?: ApiRace[]
}

export interface Stat {
  id: number
  name: string
  /**
   * Points on a piece = multiplier * the slot's `adjustment`, plus `trinketValue` on ascended trinkets and backs.
   * Exotic ones hold a jewel instead: `jewel` is what the best one for this combination gives, if there is one.
   */
  attributes: { attribute: string; multiplier: number; trinketValue: number; jewel?: number }[]
  slots: string[]
}

export interface Slot {
  /** "Coat", "Ring", "Back", or a weapon named as in the profession's `weapons`. */
  id: string
  kind: 'Armor' | 'Weapon' | 'Trinket' | 'Back'
  /** The picture of an ascended piece: armour by weight ("Heavy"), the rest under "any". */
  icon: Record<string, string>
  adjustment: Record<string, number>
  /** Armour by rarity and weight ("Ascended/Heavy"); shields by rarity. */
  defense?: Record<string, number>
  /** Weapon strength, [lowest, highest] by rarity. */
  strength?: Record<string, [number, number]>
}

export interface Upgrade {
  id: number
  name: string
  icon?: string
  description?: string
  bonuses?: string[]
  attributes?: { attribute: string; modifier: number }[]
  /** Only food and enhancements: the ascended ones, and the ones that only work against some enemies. */
  group?: 'ascended' | 'against'
  /** A few dishes give nothing outside WvW. */
  onlyWvw?: true
}

export interface GearFile {
  stats: Stat[]
  slots: Slot[]
  runes: Upgrade[]
  sigils: Upgrade[]
  relics: Upgrade[]
  food: Upgrade[]
  /** Sharpening stones, oils, crystals and potions, which the game calls enhancements. */
  utility: Upgrade[]
  /** Jade bot cores, the best one first. Their only attribute is vitality. */
  cores: Upgrade[]
}

export interface Output {
  professions: Record<string, ProfessionFile>
  gear: GearFile
}
