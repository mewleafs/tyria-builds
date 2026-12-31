// What a skill turns into when it is pressed: the next steps of its chain. No interface code here.

import { BY_TRAIT, isUnlocked, type Build, type Profession, type Skill } from './game.ts'

/**
 * What a state puts in a skill's place, such as stealth or an ambush. `src/mechanics.ts` has those states, so the
 * skill itself doesn't lead there.
 */
export const IN_A_STATE = new Set([
  44241, 39959, 40184, 69389, 71800, // The mirage's ambushes
  13129, 13126, 13115, 30210, 63314, 73005, 72924, 44087, 69316, // The thief's stealth attacks
  13138, // The one while downed
  63335, 63208, 63197, 63131, // An unleashed untamed's hammer
])

/** What a trait puts in a skill's place: the build has one or the other. */
export const IN_ITS_PLACE = new Set(Object.values(BY_TRAIT).map(({ skill }) => skill))

/** What a skill does with the same press, under a name of its own: the cannon of Overclock Signet, and against a foe that is farther away. */
export const SAME_PRESS = new Set([63374, 72920, 72931])

/** The version of a skill for another off hand: the build has one or the other. */
export const FOR_ANOTHER_HAND = new Set([71864, 63267])

/**
 * The data links a skill in the same way to what isn't its next step. Checked against the English wiki, which says which
 * skills make a chain, on 2026-12-28; `npm run data` won't refresh it.
 */
const NOT_A_STEP = new Set([
  ...IN_A_STATE,
  ...IN_ITS_PLACE,
  ...SAME_PRESS,
  ...FOR_ANOTHER_HAND,
  62528, 62618, 62857, // What the skill leaves behind, or an internal one
  62729, 10623, // Skills that have their own key
  62680, 62702, 62796, 62941, 62687, // The vindicator's other half, which has its own switch (F3)
])

/**
 * Copies of a skill under its own name, or its versions with a trait. By ID, because the names depend on the language:
 * in Spanish some real steps share theirs. A test lists any new one.
 */
const COPIES = new Set([
  76563, 76583, 77247, 77282, 79323, // Elementalist
  29591, 29991, 30881, // Engineer
  9250, 9268, 30039, 30225, 41571, 43565, 44846, 46170, 62532, 68647, 68648, 68650, 68666, 68670, 68676, 68686, 77058, 78514, 78674, 78770, // Guardian
  49068, 56925, 62586, 69385, // Mesmer
  76602, 76732, 77003, // Necromancer
  46629, // Ranger
  28625, 29082, 29114, 29197, 41858, 72359, 72363, 72366, 72389, 76917, 77159, 78505, 78587, 78681, // Revenant
  59526, 80278, 81370, // Thief
  14422, 14425, 14469, 14473, 14474, 14475, 14512, 14520, 14545, 14549, 30185, 69433, 72029, 72911, 80263, // Warrior
])

/** The skill and the steps that follow it. Only itself when pressing it doesn't change it. */
export function chainOf(profession: Profession, build: Build, first: Skill): Skill[] {
  const chain = [first]
  for (let last = first; ;) {
    // Where the data has both, the flip can skip steps.
    const next = profession.skills.get(last.next_chain ?? last.flip_skill ?? 0)
    if (!next || chain.includes(next) || NOT_A_STEP.has(next.id) || COPIES.has(next.id)) return chain
    // A weapon can be used without the specialization that brought it, and its skills still carry that one.
    if (!isUnlocked(next, build) && next.specialization !== first.specialization) return chain
    chain.push(next)
    last = next
  }
}
