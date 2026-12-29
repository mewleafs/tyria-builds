# Backlog

Only what is left to do. Whatever gets done moves to `CHANGELOG.md`.

## Owner
- [ ] Decide a finding of the design critique of 2026-12-28 that touches a settled rule: the unnamed chain steps in the clean view (F19)
- [ ] Check the ranger's hammer in the game: that its two versions can be mixed skill by skill without Untamed, and that a build code with unleashed skills opens right in both directions
- [ ] Check three doubtful totals in the game: the warrior's Great Fortitude, the engineer's Blast Shield and the evoker's fox and hare
- [ ] Show it to Spanish-speaking guilds

## Later
- [ ] What some traits add to skills still shows the numbers of every mode, because the trait's own facts don't say which is which: Enhanced Capacity Storage Unit, Overflowing Thirst, Eclipse, Over Shield, Sand Savant, Mantle of Sand, Mechanical Genius, Elevated Bond, Spectacular Sphere, Eternal Armory, Arcane Resurrection, Evocation and Speed of Synergy. Check them in the English wiki, and add them to `addedIn` in `src/modes.ts`
- [ ] Other versions of a weapon skill, which `NOT_A_STEP` in `src/chains.ts` leaves out of the chains: what a trait replaces, such as Glacial Blow
- [ ] `npm run data`: the API gives another slot or elite specialization for about ten skills from one download to the next (Worldly Impact lost its own on 2026-12-28), so check those before saving
- [ ] A short link cut at some lengths opens as another valid build without a notice, because the format has no check. Add one the next time that the format grows
- [ ] Food that gives boons, such as might on a dodge, as a source in the boons panel
- [ ] Show each relic's numbers in every mode: `public/data/modes.json` has them, with the wiki's English labels
- [ ] Situational bonuses that no boon or form controls (health thresholds, position, kind of foe)
