# Backlog

Only what is left to do. Whatever gets done moves to `CHANGELOG.md`.

## Owner
- [ ] Decide a finding of the design critique of 2026-12-28 that touches a settled rule: the unnamed chain steps in the clean view (F19)
- [ ] Check the ranger's hammer in the game: that its two versions can be mixed skill by skill without Untamed, and that a build code with unleashed skills opens right in both directions
- [ ] Check three doubtful totals in the game: the warrior's Great Fortitude, the engineer's Blast Shield and the evoker's fox and hare
- [ ] Check in the game, in PvE and PvP: the burning that Eclipse adds to the druid's Natural Convergence. The API gives 1 stack and 3 stacks of 4 seconds and the wiki doesn't say whose they are, so both show in every mode
- [ ] Show it to Spanish-speaking guilds

## Later
- [ ] Traits that add a boon or condition that only some modes have, but show it in all: Cloudburst (on Hawkeye and Bluster), Shadestep (Grasping Shadows), Life of the Party (Crescendo) and Martial Cadence (Marching Orders). The trait's own facts in `public/data/modes.json` say which mode has each one; `ADDS_ITS_OWN` in `src/modes.ts` could cover them, after checking them in the English wiki
- [ ] Other versions of a weapon skill, which `NOT_A_STEP` in `src/chains.ts` leaves out of the chains: what a trait replaces, such as Glacial Blow
- [ ] `npm run data`: the API gives another slot or elite specialization for about ten skills from one download to the next (Worldly Impact lost its own on 2026-12-28), so check those before saving
- [ ] A short link cut at some lengths opens as another valid build without a notice, because the format has no check. Add one the next time that the format grows
- [ ] Food that gives boons, such as might on a dodge, as a source in the boons panel
- [ ] Show each relic's numbers in every mode: `public/data/modes.json` has them, with the wiki's English labels
- [ ] Situational bonuses that no boon or form controls (health thresholds, position, kind of foe)
