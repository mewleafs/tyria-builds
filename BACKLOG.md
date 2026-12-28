# Backlog

Version 1 is M1 to M6, PvE only.

## M1 · Data script
- [x] One command downloads professions, specializations, traits, skills, stats, pets, legends, runes, sigils and relics in Spanish and saves only what the site needs
- [x] Retry failed requests, and never overwrite good data with an incomplete download
- [x] Check the result: 9 professions, every specialization with its traits and skills, no missing IDs
- [x] List any text still in English, so new labels are noticed after a game patch
- [x] Print a short summary of what changed since the last run
- [x] Confirm the three requests that timed out: Necromancer, Mesmer and legends

## M2 · Site and brand
- [x] Vite + TypeScript + React project with tests
- [x] TyriaBuilds logo and Guild Wars 2 look, designed for phones and for reading on video (recorded in `DESIGN.md`)
- [x] Fansite tab title, footer notice and data date

## M3 · Build
- [x] Profession, three specializations and traits
- [x] Weapon sets with their skills, plus healing, utility and elite skills
- [x] Weaver's dual attunement skills, and each race's own skills
- [x] Profession mechanics: kits, pets, shrouds and the rest (attunements and legends are done)
- [x] Skill and trait tooltips in Spanish

## M4 · Gear and stats
- [x] Armour, trinkets and weapons with their stat combinations
- [x] Runes, sigils and relics (relics moved here from Later: every current build has one)
- [x] Live attributes, including the fixed bonuses from traits
- [ ] Check the totals against the game with at least one build per profession

## M4b · One character, as in the game
Agreed with the owner on 2026-12-28 from a mock-up. Traits and gear are two tabs over a skill bar that never leaves the screen.
- [x] One active state: weapon set, legend, pet, attunement, form (kit, shroud) and land or underwater, as when playing
- [x] Live attributes: active set, signets, boons and the traits that depend on them, saying where each bonus comes from
- [x] Tooltips change with the chosen traits and the current power
- [x] Underwater: its own weapons, breather, sigils, skills, legends and pets
- [x] Profession and race at the top, as a character; race skills in their own group
- [x] Gear laid out like the game's equipment panel
- [x] New look close to the game's interface, on desktop and phone
- [x] The address always holds the build, so reloading keeps it, and every change can be undone
- [x] Without a build in the address, the page starts at the first screen; "Nueva build" and the logo go back to it
- [ ] Owner: check the order of the gear slots, and that might also raises converted attributes, against the game

## M5 · Share
- [x] Share link that holds the whole build (`src/link.ts`)
- [ ] Import and export the game's build codes (they carry no gear, so say so)
- [ ] Clean view of a build for videos and screenshots

## M6 · Publish
- [x] Publish automatically on each push to the `publish` branch
- [ ] Owner: allow the `publish` branch in GitHub's Settings, Environments, `github-pages`
- [ ] Owner: point `tyriabuilds.com` at GitHub Pages in the domain's DNS, then turn on "Enforce HTTPS"
- [ ] Recheck ArenaNet's rules and choose a licence for our code
- [ ] Show it to Spanish-speaking guilds and decide on M7 from their answers

## M7 · PvP and WvW
- [ ] Get the PvP and WvW values from the wiki in the data script, checking its licence first
- [ ] Mode selector that changes the numbers
- [ ] PvP amulets and runes

## Later
- [ ] Food and utility items
- [ ] Infusions
- [ ] Situational bonuses that no boon or form controls (health thresholds, position, kind of foe)
