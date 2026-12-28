# Changelog

What is done, newest first. What is left lives in `BACKLOG.md`.

## 2026-12-28

### The editor
- PvE, PvP and WvW: a selector next to the race changes the numbers of skills, traits and attributes, and PvP has its own gear (amulet, rune, sigils and relic). The link keeps the mode.
- Clean view: the whole build in one picture with nothing to press, for videos and screenshots. It fills any window from 1100 pixels wide and its exit button hides while the mouse rests.
- Share menu: copy the link, copy the game's build code, or paste one. The first screen takes a code too.
- English as a second language, with a switch in the header. The game's texts are the official ones in both, and switching keeps the build.
- The relic goes between the accessories and the amulet, as in the game.
- Professions go in three rows by armour (heavy, medium, light), as in the game.
- One character, as in the game: traits and gear are two tabs over a skill bar that never leaves the screen, with one active state (weapon set, legend, pet, attunement, form, land or underwater).
- Live attributes with the active set, signets, boons and the traits that depend on them, saying where each bonus comes from. Tooltips change with the chosen traits and the current power.
- Underwater has its own weapons, breather, sigils, skills, legends and pets.
- Weapons, armour and trinkets show plain icons of the game, so none looks like a particular skin.
- Gear laid out like the game's equipment panel: armour, trinkets, weapons, runes, sigils and relics.
- Profession mechanics: kits, pets, shrouds, attunements, legends and the rest, with the weaver's dual attunement and each race's skills.
- The address always holds the build, so reloading or sharing it keeps it, and every change can be undone.
- Attribute totals match gw2skills.net in nine reference builds, one per profession. Fixed: signets and might no longer raise converted attributes, percentages are cut instead of rounded, and two missing traits count.

### Site and data
- Credits in the footer: mewleafs, with social links and email.
- The link format is documented in `docs/links.md`, so anyone can make a link to a build.
- One command downloads the game's data in Spanish and English, checks it and saves only what the site needs. It never replaces good data with an incomplete download.
- New logo: a T of trait nodes that is also a sword, whose gem takes the profession's colour.
- TyriaBuilds logo and look (`DESIGN.md`), fansite title, legal notice and data date.
- Publishes to tyriabuilds.com from the `publish` branch.
- MIT licence for the code. ArenaNet's content terms (version of 2025-10-28) checked again: nothing new.
