# Backlog

Only what is left to do. Whatever gets done moves to `CHANGELOG.md`.

## Owner
- [ ] Decide a finding of the design critique of 2026-12-28 that touches a settled rule: the unnamed chain steps in the clean view (F19)
- [ ] Check the ranger's hammer in the game: that its two versions can be mixed skill by skill without Untamed, and that a build code with unleashed skills opens right in both directions
- [ ] Check three doubtful totals in the game: the warrior's Great Fortitude, the engineer's Blast Shield and the evoker's fox and hare
- [ ] Check in the game, in PvE and PvP: the burning that Eclipse adds to the druid's Natural Convergence. The API gives 1 stack and 3 stacks of 4 seconds and the wiki doesn't say whose they are, so both show in every mode
- [ ] Check in the game, in PvE: that what turns vitality into another attribute also reads the jade bot core's. The site counts it, as it does with the rest of the gear, and the wiki doesn't say
- [ ] Show it to Spanish-speaking guilds

## Next (agreed on 2026-12-30)
- [ ] **Where a boon comes from when its button isn't in sight.** The sources already count both weapon sets, every attunement, legend, kit and form; what's missing is the mark.
  - Green ring, as now: this button gives the boon. New ring, dashed and light blue: what gives it is inside or behind this one, such as the other weapon set, an attunement, a kit, a form, a legend, another step of a chain, the key with a list, or the "Rasgos" or "Equipo" tab. Green wins when a button does both.
  - The text of each source says the way there, such as "Símbolo de presteza (Báculo, set 2)".
  - 56 of the elementalist's 200 weapon skills don't say their attunement, such as Healing Rain: the skill lacks it in the API, but the profession's list of weapons has it.
  - Land and water stay apart. `DESIGN.md` gets the new colour, which has to hold underwater too.
- [ ] **Which expansions a build needs.** A small "Necesita: …" beside the profession, race and mode, and a line in the clean view. A click says what asks for each one.
  - Elite specialization: its own. An elite weapon without its specialization, and the weapons added with it (Expanded Weapon Proficiency): Secrets of the Obscure. Spear on land: Janthir Wilds. Revenant: any of the first three. A relic that isn't core: its own, `requires` in the wiki's infobox, and some take either of two; none in PvP, which gives them all.
  - Combinations of attributes are a note apart: legendary gear has them all. The jade bot core asks for none.
  - By name, never with the expansions' logos.

## Later
- [ ] Traits that add a boon or condition that only some modes have, but show it in all: Cloudburst (on Hawkeye and Bluster), Shadestep (Grasping Shadows), Life of the Party (Crescendo) and Martial Cadence (Marching Orders). The trait's own facts in `public/data/modes.json` say which mode has each one; `ADDS_ITS_OWN` in `src/modes.ts` could cover them, after checking them in the English wiki
- [ ] Other versions of a weapon skill, which `NOT_A_STEP` in `src/chains.ts` leaves out of the chains: what a trait replaces, such as Glacial Blow
- [ ] `npm run data`: the API gives another slot or elite specialization for about ten skills from one download to the next (Worldly Impact lost its own on 2026-12-28), so check those before saving
- [ ] Food that gives boons, such as might on a dodge, as a source in the boons panel
- [ ] Show each relic's numbers in every mode: `public/data/modes.json` has them, with the wiki's English labels
- [ ] Situational bonuses that no boon or form controls (health thresholds, position, kind of foe)
