# TyriaBuilds

Guild Wars 2 build editor in Spanish, made to replace gw2skills.net in the owner's videos and to be shared with other players. Tasks live in `BACKLOG.md`.

## Decisions (2026-12-28)
- **Static site on GitHub Pages.** No server, accounts or database. A build is stored in its share link, after the `#`, with a format version number so old links keep working.
- **Spanish only.** The site's own interface is written in Spanish. Code, docs and commits are in English; the README is in Spanish.
- **Saved data, never live API calls.** `npm run data` (about a minute) saves the data in `public/data`, and the site ships that copy. Updating is: run it, commit, push. It writes nothing if the data is incomplete or unchanged.
- **Repository and address:** `mewleafs/tyria-builds`, published on every push to `main` by `.github/workflows/publish.yml`. GitHub Pages redirects to the custom domain `tyriabuilds.com`. Paths are relative (`base: './'`), so the site works at the domain and at `mewleafs.github.io/tyria-builds`.
- **PvE first.** PvP and WvW come after version 1 has been shown to Spanish-speaking guilds.
- **Own code and design.** Don't copy code, layout or assets from gw2skills.net.
- **Commits are by mewleafs only.** Author and committer use the mewleafs name and email, set in this repository's own Git config because the computer's global identity is another one. Check `git var GIT_AUTHOR_IDENT` before the first commit in a new clone. No attribution lines.
- **Planned stack:** Vite + TypeScript + React.

## Brand
- **Name:** TyriaBuilds, one word. It is not a Leafs product: no Leafs name, logo or styling. At most a small "Creado por Mewleafs" in the footer, if the owner asks for it.
- **Browser tab:** `TyriaBuilds · Fansite no oficial de Guild Wars 2`
- **Tagline:** `Editor de builds de Guild Wars 2 en español`
- **Look:** clearly Guild Wars 2 (painterly fantasy, profession colours, the game's own skill and trait icons), but with our own logo. Never use the game's logos or the dragon emblem.

## ArenaNet's rules
Source: https://www.arena.net/en/legal/content-terms-of-use (version of 2025-10-28). Recheck before publishing.
- The tab title must say it is an unofficial fansite, and the footer must carry the copyright notice (text in `README.md`).
- Translating their content is prohibited. Skill, trait and item text comes only from the API's official Spanish, never from our own or a machine translation.
- Non-commercial. Discreet, non-gating ads are allowed; donations are not among the listed exceptions, so no donation button.
- Don't redistribute their content as standalone assets. Load icons from `render.guildwars2.com`.

## Data facts
Checked against `https://api.guildwars2.com/v2` with `lang=es` on 2026-12-28.
- All 36 elite specializations are present in Spanish. 999 traits, 4772 skills, 191 stat combinations, 67 pets.
- Some fact labels come back in English, such as `Recharge`. The API has the official Spanish wording on other skills, so `OFFICIAL_LABELS` in `scripts/data/build.ts` swaps them. The script lists any new ones. `Apply Buff/Condition` is dropped: show the fact's `status` instead.
- Requests time out at times, so the script retries them. Items can't be searched by type, so it reads all 74,814.
- Points on a piece of gear = multiplier × the slot's `adjustment`, plus `trinketValue` on trinkets and backs. Example: Berserker's ascended amulet, 0.35 × 358.512 + 32 = 157 Power.
- Descriptions carry the game's markup (`<c=@abilitytype>…</c>`, `<br>`), which the site must interpret.
- `skills_by_palette` (professions, schema `2019-12-19` or later) maps the IDs used in the game's build codes.
- The API has no PvP/WvW values where checked: Fireball (5491) returns only the PvE damage multiplier 1.4, while the English wiki lists 0.666 for PvP/WvW.
