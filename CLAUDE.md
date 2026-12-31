# TyriaBuilds

Guild Wars 2 build editor in Spanish, also in English, made to replace gw2skills.net in the owner's videos and to be shared with other players. `BACKLOG.md` holds only what is left to do; whatever gets done moves to `CHANGELOG.md`.

## Decisions (2026-12-28)
- **Static site on GitHub Pages.** No server, accounts or database. A build is stored in its share link, after the `#`.
- **Spanish first, English as the second language.** Everything on the site exists in both, and it opens in Spanish until the visitor switches. `?lang=en` in the address opens it in English, and opening such a link doesn't change the visitor's own choice. English is also the quick way to check a translation. Code, docs and commits are in English; the README is in Spanish.
- **Follow the game's own patterns** (order, layout, names) wherever the game has one. Example: professions go in three rows by armour, heavy, medium and light.
- **Saved data, never live API calls.** `npm run data` (about two minutes) saves the data of both languages in `public/data/es` and `public/data/en`, and the site ships that copy. Updating is: run it, commit, push. It writes nothing if the data is incomplete or unchanged.
- **Repository and address:** `mewleafs/tyria-builds`, published from the `publish` branch by `.github/workflows/publish.yml`. GitHub Pages redirects to the custom domain `tyriabuilds.com`. Paths are relative (`base: './'`), so the site works at the domain and at `mewleafs.github.io/tyria-builds`.
- **PvE, PvP and WvW.** The PvP and WvW numbers come from the English wiki, which the owner accepts as the source of truth.
- **Own code and design.** Don't copy code, layout or assets from gw2skills.net.
- **Commits are by mewleafs only.** Author and committer use the mewleafs name and email. Check `git var GIT_AUTHOR_IDENT` before the first commit in a new clone. No attribution lines.
- **Nothing personal in the repository.** No paths, names or details of the owner's computer or other projects, in files or commits. The only name is mewleafs, with the public email and social links in the footer.
- **Never push or publish without the owner's word.** New work is shown locally first (`npm run dev`), for the owner to judge. "Push" means pushing to `main`, which doesn't touch the site. "Publish" means merging `main` into `publish` and pushing that branch, which updates the live site.
- **Stack:** Vite + TypeScript + React.
- **Stages:** alpha, open beta since the first publish of the editor (2026-12-28), then full release. Old links must keep working (`src/link.ts` says how).
- **The link format is public**, in `docs/links.md`. Any change to `src/link.ts` goes there too; `tests/links-doc.test.ts` checks it.

## Brand
- **Name:** TyriaBuilds, one word. The creator's credit goes in the footer ("Creado por mewleafs", social links and email), never in the brand.
- **Browser tab:** `TyriaBuilds | Fansite no oficial de Guild Wars 2`, with the build's name first once there is one: `Cazadragones | TyriaBuilds | …`
- **No dots between words** (`·`): they look AI-made. Use `|` in titles, and commas, parentheses or a full stop elsewhere.
- **Tagline:** `Editor de builds de Guild Wars 2 en español`
- **Look:** clearly Guild Wars 2 (its specialization paintings, profession colours and official icons), but with our own logo. Never use the game's logos or the dragon emblem.
- **No AI-generated images.** Artwork is official, except the race icons (see below); the logo is a vector drawn by hand in code (`src/components/Logo.tsx`, `public/favicon.svg`).

## ArenaNet's rules
Source: https://www.arena.net/en/legal/content-terms-of-use (version of 2025-10-28, still current on 2026-12-31). Recheck before publishing.
- The tab title must say it is an unofficial fansite, and the footer must carry the copyright notice (text in `README.md`).
- Their terms prohibit translating their content. The owner knows and accepts our own translations as a last resort (see "Game text" below).
- Non-commercial. Discreet, non-gating ads are allowed; donations are not among the listed exceptions, so no donation button.
- The code is MIT (`LICENSE`), which doesn't cover their content: the README says so.
- Don't redistribute their content as standalone assets. Load icons from `render.guildwars2.com`. The owner's exception: official icons that server lacks load from the Spanish wiki (`src/wiki-skills.ts`). Popular fan-made icons are fine only where there is no official one: the race icons, drawn by Aspectacle under the GFDL, load from the English wiki and are credited in the footer.

## Game text (source of truth, in this order)
1. **The API's official Spanish.** It holds the in-game names and always wins.
2. **The Spanish wiki** (`wiki-es.guildwars2.com`), usually updated soon after the game.
3. **Our own translation**, only when neither has it. Mark each one in the code with `// own translation`, so it is easy to find and replace once the API or the wiki has the text.

The wikis are also fine for facts and numbers the API lacks. Note in the code which text and facts came from a wiki, since `npm run data` won't refresh them.

## Data facts
Checked against `https://api.guildwars2.com/v2` with `lang=es` on 2026-12-28.
- All 36 elite specializations are present in Spanish. 999 traits, 4772 skills, 191 stat combinations, 67 pets.
- Some fact labels of the Spanish data come back in English, such as `Recharge`, and one of the English data as a code, `StunBreak`. The API has the official wording on other skills, so `OFFICIAL_LABELS` in `scripts/data/build.ts` swaps them, per language. The script lists any new ones. `Apply Buff/Condition` is dropped: show the fact's `status` instead.
- Requests time out at times, or are refused with a 429 when the script runs twice in a row, so it retries them. Items can't be searched by type, so it reads all 74,814.
- Points on a piece of gear = multiplier × the slot's `adjustment`, plus `trinketValue` on ascended trinkets and backs. Exotic ones add `jewel` instead, what the best exotic jewel with the same attributes gives; not every combination has one. Example: Berserker's ascended amulet, 0.35 × 358.512 + 32 = 157 Power.
- The API doesn't say which value of a trait is for PvE, nor what a bonus depends on. `TRAITS` in `src/gear.ts` was checked against the English wiki, and tests report any that the data no longer matches.
- Bonuses of the kind "X based on Y" read the total before other conversions, and leave out signets, might and what traits add to might. The Hero panel cuts decimals instead of rounding them. `tests/reference.test.ts` holds one build per profession checked against gw2skills.net.
- Descriptions carry the game's markup (`<c=@abilitytype>…</c>`, `<br>`), which the site must interpret.
- The API gives about ten skills another kind, slot, elite specialization or link in Spanish than in English, always the same way. `settle` in `scripts/data/settle.ts` leaves one answer for both, the saved one if either language still says it, and `npm run data` prints them.
- `public/data/needs.json`, shared by both languages, has the expansion that each relic, pet and combination of attributes asks for, from the English wiki; `npm run data` refreshes it. The rest of the rules (elite specializations, weapons, revenant) are in `src/expansions.ts`, from the English wiki, read on 2026-12-30, and it won't refresh those.
- `skills_by_palette` (professions, schema `2019-12-19` or later) maps the IDs used in the game's build codes.
- The API doesn't have PvP/WvW values, or gives them mixed with the PvE ones and nothing to tell them apart. Example: Fireball (5491) returns only 1.4, and the English wiki lists 0.666 for PvP/WvW. `npm run data` reads the wiki's "Split skills", "Split traits" and "Split relics" categories and saves `public/data/modes.json`, shared by both languages: what to change in each skill's `facts`, by place, in each mode, PvE too. `factsIn` in `src/modes.ts` applies it, before `liveFacts`.
- What can't be matched with certainty keeps the PvE numbers, and its ID goes in `partial`, for the site to say so (`isPartial`). `npm run data -- --unmatched` lists them with the reason; most are numbers that a trait also changes.
- What a trait adds to a skill comes from the API with the numbers of every mode together. `addedIn` in `src/modes.ts` keeps the mode's own, by the trait's own facts, by the skill's initiative or, for thirteen traits, by hand: `SORTED` and `ADDS_ITS_OWN`, from the English wiki, read on 2026-12-28, and `npm run data` won't refresh them. Where nobody says it, all of them stay, and a test lists those.
- The wiki gives a skill's damage and healing for all its hits together, the API for each one. The API rounds times to whole seconds.
- The API has some of a trait's boons only with the numbers of one mode, or gives them in all. `ONLY_ITS_OWN` and `withItsChange` in `src/modes.ts` go by the trait's own facts in each mode.
- The relics' numbers by mode come with the wiki's English labels, and `src/relics.ts` has the words for them. A test lists the labels without words.
- PvP gear (`public/data/pvp.json`): one amulet from `/v2/pvp/amulets`, one rune that gives its six bonuses, two sigils per weapon set and a relic. Runes and sigils for PvP are items of their own, level 0. The API keeps removed ones, so the wiki says which are current. Armour and weapons count as exotic; there is no food, infusions or race skills.
- The PvP and WvW attribute bonuses (`TRAITS_IN`, `CONDITIONAL_IN`, `BOON_POINTS_IN`, `LEGENDS_IN` in `src/modes.ts`) come from the English wiki, read on 2026-12-28, and `npm run data` won't refresh them.
- The API doesn't give what a signet's passive or a boon adds to the attributes, nor which traits need a boon, form or weapon. Those numbers (`SIGNETS`, `BOON_POINTS`, `CONDITIONAL` in `src/gear.ts`) come from the Spanish wiki and gw2skills.net, read on 2026-12-28, and `npm run data` won't refresh them.
- What depends on the situation is in `SITUATIONS` (`src/situations.ts`), from the API's facts and the English wiki, read on 2026-12-31, and `npm run data` won't refresh it. Bonuses to the damage itself aren't attributes, so they stay out. A percentage of every attribute reads the total before conversions, which nobody confirms. `NOT_COUNTED` in `src/gear.ts` has the one trait whose number the sources disagree on.
- The mech's attributes (`src/mech.ts`) are a base plus a share of the mechanist's. The shares come from the traits' own facts, by mode, and `SHARES` says by their order which attributes each one is for (a test checks it against the English labels). The base (`BASE`, `HEALTH`), the limits (`MOST`) and what it reads come from the English wiki, ArenaNet's notes and gw2skills.net, read on 2026-12-31, and `npm run data` won't refresh them. The mech reads the finished total, conversions included, without might. The limits are on what it reads of the mechanist, which is our reading of the numbers the wiki measured in 2022. gw2skills.net has no limits, counts might and gives every mech more critical chance.
- Damage in tooltips = weapon strength × power × the fact's `dmg_multiplier` × hits / 2597 (standard armour). Skills without a weapon use a strength of 690.5. Kits and conjured weapons (`BUNDLE` in `src/now.ts`) and profession keys go by the rarity of the main hand's weapon, from the English wiki, read on 2026-12-28. Where it isn't known (shrouds, pets, mechs) the details show the multiplier.
- The API gives some numbers without a label: they are defiance damage, and `DEFIANCE` in `scripts/data/build.ts` names them.
- Both languages have the same records in the same order, and `npm run data` checks it. Logic never depends on the language: boons and conditions are known in the code by their English name, `src/words.ts` holds the names, and `src/i18n.ts` the language in use.
- The API doesn't say what triggers a trait, only the boons it gives. `NEEDS` in `src/boons.ts` says it for the traits that depend on the build, from their descriptions. **A build counts only on itself:** a trait shows as a source only when the build has what triggers it, never what other players could bring. A combo needs a field and the right finisher from two of its skills. `COMBOS` says what each one does, from the English wiki. `MOVEMENT` lists the movement skills, from the English wiki.
- `src/ways.ts` finds the buttons that lead to what gives a boon by trying them, so whatever changes the bar is right by itself.
- 56 of the elementalist's weapon skills lack `attunement` in the API. The profession's list of weapons has it, and `toProfession` in `src/game.ts` fills it in.
- `BY_TRAIT` in `src/game.ts` has the skills that a trait changes for others, which the API only links. `IN_ITS_PLACE` in `src/chains.ts` keeps them out of the chains.
- What everybody can trigger (critical hits, dodges, the profession's keys) is in `WHEN` in `src/triggers.ts`, by hand, only to say it. A new trait that gives something needs an entry there or in `NEEDS`: a test lists the ones without.
- Special effects are every timed effect of the data that isn't a boon or condition, minus `NOT_EFFECTS` in `src/effects.ts` and minus the ones that are only what one skill or trait does under its own name, such as Flame Wheel (`ownEffects`, with its exceptions by hand in `NAMED_ALIKE` and `NAMED_APART`). That file also holds what relics (`RELICS`) and sigils (`SIGILS`) give, what makes a boon longer or stronger, and the boons that the API leaves out of eleven records as an empty `BuffArray` (`LISTED`). Those numbers come from the English wiki, read on 2026-12-28, and `npm run data` won't refresh them.
- Food and enhancements (`food` and `utility` in `gear.json`, from `scripts/data/nourishment.ts`) are the level 80 consumables of those types. The API gives their bonuses as text, which `parseNourishment` in `src/gear.ts` reads in both languages; only points at all times and conversions count in the attributes. It has no bonuses for the ascended dishes and about ten others, so `npm run data` reads those from each language's wiki. Three "Mists-Infused" dishes only work in WvW (`onlyWvw`). Conversions read the food's points too, except the Dragon's Revelry Starcake's (`NOT_CONVERTED`, from the English wiki, read on 2026-12-28).
- Boon duration, with what traits add to one boon, stops at +100%. It doesn't change special effects.
- `FOOD` in `src/effects.ts` has the dishes that give boons. The API's text says which and how often, and the times come from the English wiki, read on 2026-12-31, except seven that it lacks (the comment says which). A test lists new dishes.
- Jade bot cores (`cores` in `gear.json`) are the items of type `PowerCore`. The API gives their vitality only inside the description, so `npm run data` reads it from there. They count only in PvE (`coreOf` in `src/gear.ts`, from the English wiki, read on 2026-12-30), although the API lists them for WvW too. Any level 80 character can use one, without End of Dragons.
- Infusions add 5 each, and 18 fit with every piece ascended (`ROOM` in `src/gear.ts`, from the English wiki). Exotic pieces have no room.
- The next step of a skill's chain is `next_chain`, or else `flip_skill`. The flip also links copies, trait versions, ambushes and stealth attacks: `NOT_A_STEP`, `IN_A_STATE` and `COPIES` in `src/chains.ts` leave those out, checked against the English wiki on 2026-12-28. `npm run data` won't refresh them; a test lists new links between skills with the same name.
- Ambush and stealth are states of their own, with a button beside the profession's keys (`stateSet` in `src/mechanics.ts`): the mirage's and the untamed's ambushes and the thief's stealth attacks change skill 1, and stealth changes 2 to 5 of the ranger's land spear. A deadeye's stealth attacks are the "Malicious" ones. "Unleash Ranger" on its own changes only the hammer's 2 to 5: the API has no unleashed first skill. The API links few stealth attacks, so the rest are in `scripts/data/unlinked.ts`. The mirage's trait lacks the dagger's and the rifle's ambushes (`MIRAGE_AMBUSHES` in `src/mechanics.ts`). Read from the API on 2026-12-28.
- The ranger's hammer is the only weapon with skills to pick (`VERSIONS` in `src/game.ts`), except for untameds, whose "Unleash Ranger" changes all four. From the English wiki's "Chat link format", read on 2026-12-28; no real build code with a picked version has been checked.
- `traited_facts` on skills and traits hold the values a chosen trait changes; `src/live.ts` applies them.
- A build has two loadouts, land and water: weapons, skills, legends and pets are separate, traits and most gear are shared. The breather replaces the helmet underwater.
