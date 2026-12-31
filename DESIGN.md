---
name: TyriaBuilds
description: Guild Wars 2 build editor in Spanish that looks and answers like the game's hero panel over its skill bar
colors:
  bg: "oklch(0.165 0.006 70)"
  panel: "oklch(0.225 0.011 55)"
  raised: "oklch(0.3 0.016 60)"
  deep: "oklch(0.14 0.008 50)"
  hud: "oklch(0.13 0.005 80)"
  line: "oklch(0.38 0.018 65)"
  edge: "oklch(0.54 0.03 70)"
  ink: "oklch(0.95 0.014 85)"
  soft: "oklch(0.8 0.022 80)"
  gold: "oklch(0.85 0.095 84)"
  red: "oklch(0.42 0.135 27)"
  up: "oklch(0.83 0.17 142)"
  down: "oklch(0.76 0.13 35)"
  leads: "oklch(0.82 0.13 232)"
  ascended: "oklch(0.7 0.21 358)"
typography:
  display:
    fontFamily: "'Alegreya Variable', serif"
    fontSize: "clamp(2.25rem, 5vw, 3.25rem)"
    fontWeight: 700
    lineHeight: 1
  headline:
    fontFamily: "'Alegreya Variable', serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.05
  title:
    fontFamily: "'Alegreya Sans', sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: "'Alegreya Sans', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.25
  label:
    fontFamily: "'Alegreya Sans', sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.02
  key-label:
    fontFamily: "'Alegreya Sans', sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1
rounded:
  control: "3px"
  panel: "4px"
components:
  button:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.125rem 0.625rem"
    height: "2rem"
  button-hover:
    backgroundColor: "{colors.raised}"
  segment-active:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
  plate-active:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  option-chosen:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.gold}"
    rounded: "{rounded.control}"
  search:
    backgroundColor: "{colors.deep}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.25rem 0.75rem"
  tab-active:
    backgroundColor: "{colors.red}"
    textColor: "{colors.ink}"
  popover:
    backgroundColor: "{colors.deep}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "0.875rem 1rem 1rem"
---

# Design System: TyriaBuilds

The code is `src/styles.css` and `src/components/`. This file says what the values are for.

## Overview

**Creative North Star: "The Hero Panel over the Skill Bar"**

You are playing one character, not filling in a form. Dark sheets with rough painted edges hold the traits, the gear and the attributes; the skill bar stays along the bottom, as in the game. Swap weapons, enter a shroud or dive, and the bar and the numbers change at once and say why.

The page is always dark, because it is used next to the open game and in videos. The colour comes from ArenaNet's own paintings and icons; the interface around them stays quiet.

**Key Characteristics:**
- One active state: one weapon set, one legend, one pet, land or water.
- Every chosen specialization is a strip of its official painting, with the chosen traits framed along a lit path that runs from tier to tier.
- Names are always written on traits, skills and gear pieces, so a video viewer can read them.
- Gold is chosen, green raises a number or gives a boon, dashed blue says where to look, dim is not in use.

## Colors

Warm charcoal and cream, with a few colours that each have one job.

### Primary
- **Gold** (`gold`): headings, what is chosen, hover on controls, keyboard focus and the small arrow that means "can be changed".

### Secondary
- **Rising green** (`up`): a raised number, its gain, an active boon and what gives the boon that is being looked at. Also what is temporarily on: the open attunement or form, its plate and "en uso".
- **Falling orange** (`down`): only the brief "−120" beside a number that just dropped.

- **Leading blue** (`leads`): only the dashed ring of a button or tab that has inside what gives the boon being looked at.

### Tertiary
- **Brick red** (`red`): only the brush stroke under the open tab. The health orb has its own red gradient.
- **Ascended pink** (`ascended`): only the frame of ascended gear. A relic and an exotic piece have none, and an exotic piece also says so in words.
- **Profession colour** (`--prof`): `oklch(0.84 0.115 var(--h))`, with the hue set by `data-profession`. It lights the path and frame of chosen traits, and the border of a hovered profession on the first screen.

### Neutral
- **Charcoals**: `bg` page, `panel` sheets and buttons, `raised` hover and active, `deep` popovers and search fields, `hud` skill bar.
- **Lines**: `line` for dividers and quiet borders, `edge` for control borders and painted edges.
- **Text**: `ink` for text, `soft` for secondary text and what isn't chosen.

### Named Rules
**The One Meaning Rule.** Gold is chosen or changeable, green is raised or running, dashed blue leads to it, pink is ascended, red is the open tab. Don't borrow one for decoration.

**The Water Rule.** Underwater, `data-water` on `<html>` turns the seven charcoals and lines blue (hues 225 to 238) and gives the orb a blue rim. Text and meaning colours stay the same.

## Typography

**Display Font:** Alegreya (`'Alegreya Variable', serif`)
**Body Font:** Alegreya Sans (`'Alegreya Sans', sans-serif`)

One family with two voices: the serif names people and places, the sans does the work.

### Hierarchy
- **Display** (700, 2.25 to 3.25rem): the first screen's title.
- **Headline** (700, 1.25 to 1.5rem): the wordmark, the character, specializations and professions. The set number on a plate is also serif.
- **Title** (700, 1.1875rem; 1.0625rem for groups): gold headings in the sans.
- **Body** (500, 1.0625rem): almost everything. Explanations stop at 65ch, and the legal text at 52ch.
- **Small** (500, 1rem): buttons, the language switch, second lines of the gear and the hints in "Compartir".
- **Label** (500, 0.9375rem): skill names, second lines and the legal text.
- **Key label** (500, 0.875rem): the F keys and their names.

Between 40 and 56rem the professions of the first screen go in three narrow columns, with their names at 1.125rem.

### Named Rules
**The Video Rule.** Nothing under 15px, except 14px on the F keys, the line under the wordmark and the number of stacks over a boon.

**The No Dots Rule.** No `·` between words. `|` in titles; commas, parentheses or a full stop elsewhere.

**The Whole Name Rule.** Names wrap instead of being cut. A word breaks with a hyphen only if it is wider than its place (`Words.tsx`).

Attribute values use lining, tabular figures, so they don't jump when they change.

## Layout

On a wide screen: a slim top row (logo, character, tabs, actions), then the open sheet with a 19rem attributes column at its right, and the skill bar fixed to the bottom. The three strips share the height that is left. The health orb splits the bar: weapon skills under the F keys at its left, slot skills under the boons at its right, weapon sets and environment at the ends.

| Width | What changes |
|---|---|
| Over 110rem | The page stops growing and stays in the middle; only the background of the skill bar goes on to the edges. |
| 80rem and up | Everything in one row, with the attributes always in sight. The plates' weapon icons show from 96rem. Up to 92rem the attributes take 17rem, the gear's side columns 14.5rem, and the traits' names are a step smaller. |
| Under 36rem high, 56 to 80rem wide (200% zoom) | The skill bar goes with the page instead of staying at the bottom. |
| Under 51rem high, from 56rem wide | A lower skill bar and tighter trait rows. |
| Under 47rem high, from 80rem wide | Strips of 7.5rem, so that the three show. Up to three F keys have their names beside them. |
| Under 80rem | The attributes go above the sheet in three columns; the plates go over the skills. |
| 56rem and up, with a finger | Buttons, segments and gems of 2.5rem. |
| Under 67rem | The line under the wordmark goes. |
| Under 60rem | Gear in two columns; its options open as a sheet. |
| Under 56rem | Phone: four views (Rasgos, Equipo, Habilidades, Atributos) in a bar at the bottom, with the ten skills in a slim row over it in Rasgos and Equipo; a tap on one opens Habilidades with its details. Header of two rows (brand, "Compartir" and "Menú"; then who it is), choosers as sheets, no orb. |
| 40 to 56rem | The phone's views with two or three columns inside. Traits go in strips only if the window is wider than it is tall. |
| Phone held sideways (under 30rem high) | One header row, and no row of skills over the tabs. |

Gaps are small, mostly 0.25 to 1rem. The focused control always stays clear of what is fixed at the bottom (`--covered`). The side margin is `clamp(0.75rem, 1.8vw, 1.75rem)`, or what centers the page on a wide screen (`--side`). Over 1600 × 960 pixels the root font size grows with the window, up to 125%, and with it everything else; the clean view has its own scale. Under 56rem, main controls grow to 2.5 to 3rem high.

## Elevation & Depth

The page is flat: depth comes from the charcoals and the painted edges. Only what floats has a shadow.

### Shadow Vocabulary
- **Popover** (`0 14px 34px #000a`): choosers.
- **Details** (`0 10px 26px #000a`): the box that explains a skill or trait.
- **Veil** (`#0009`): behind a chooser that opens as a sheet.

Names over a painting have a dark text shadow (`0 1px 5px #000, 0 1px 2px #000`), and the painting fades into dark under the traits and behind the specialization's name. Every name keeps a contrast of 4.5 to 1 there (3 to 1 the big ones).

## Shapes

- Sheets and the skill bar have a 2px `edge` line roughened by the SVG filter `#edge`; the open tab uses `#brush`. Both are in `App.tsx`. They go on a `::before`, never on the text.
- Controls and icons have a 3px radius, floating panels 4px. Phone sheets have square corners.
- Fixed traits are hexagons, traits you choose are squares, health is a circle.
- A dashed box is an empty place; a plus inside means you can fill it.

## Components

### Painted strip (signature)
The specialization's painting fills the strip, with its name and "Cambiar" at the lower left. The chosen trait has a 2px frame in the profession colour around its icon and name, full colour and bold text; the fixed trait has a rim of the same colour. The frame stops at 15rem and the lines take the rest of the width. A 2px line joins them from tier to tier, curved when the row changes, and never crosses a name. A name of three lines makes its frame grow without moving the rows. The other traits are grey and dim, and light up on hover. An empty strip lists every specialization that fits, one click away. Under 56rem the name and "Cambiar" go in a row on top. Under 40rem, and up to 56rem in a window held upright, the painting becomes a banner over three columns: the fixed trait on top, then the three to choose, each with its name below. There the line joins only the chosen traits, and changes rows between the columns, where it crosses no name.

### Plates
For what comes in twos: weapon sets, legends and pets. A click puts it in use; a click on the one in use, or its arrow, opens its chooser. In use: `raised` with a gold border. The other: `soft` text and grey icons. A form such as a shroud adds a green-bordered plate with "Salir", over the weapon sets on a wide screen, under them on a smaller one, and over the tabs on a phone, where the row of skills goes in the other views. Except on phones, builds that have a form keep its room empty until then, so that opening it leaves the bar as it was (only names of four lines still push it). A switch between two halves of skills 6 to 0, such as the vindicator's, adds none: its key is lit and goes back.

### Skills
The icon with its key in the upper left corner and its name below.
- **Can be changed:** a gold arrow in the lower right corner, or a plus while empty.
- **Changes the bar** (attunements, shrouds): no arrow; a green ring while it is on. The place of a key that it adds is empty until then, so that the rest don't move.
- **Comes with something else** (weapon skills): no arrow; it only shows its details.
- **Has a chain:** a dot per step over the bottom of the icon, gold for the current one. A click goes to the next step, and from the last to the first. Skills 6 to 0, whose click opens the chooser, do it with the small "Usar" button, 1.5rem high, over the top of the icon and clear of the boons. Changing weapons, form or attunement goes back to the first step.
- **Has two versions to pick:** the gold arrow of the chosen skills. A click opens a chooser with both. Only the ranger's hammer has them.

### Choosers
One component (`Popover`, `Options`) for everything. Above 56rem it opens beside its button, wherever there is room; below, it is a sheet from the bottom with a title and "Cerrar". Long lists have a search on top, by name or effect. The chosen option is `raised` with a gold outline and gold name, and "Quitar" with its name empties the place. A search also looks in the facts. A list is one Tab stop, at the chosen option, arrow keys move between options and Escape closes. What a choice adds on top of a list that stays open doesn't move the list from under the pointer. On a phone each option also shows its description.

### Gear
Pieces sit at both sides, as in the game's equipment panel, and the middle shows the options for the selected one. What the piece has now goes on top of its options; in a low window it takes one line, and the hints go, so that the options show. A weapon opens on its attributes, and "Cambiar arma" goes to the list of weapons. Only a piece with attributes has the pink frame. Runes and sigils are separate buttons on their piece. The weapon set that isn't in use is dimmed.

In PvP the panel is one list on the left (amulet, rune, relic, weapons with their sigils) and what is being changed on the right.

The relic's text has no numbers, so a small table under it has the ones that change with the game mode, with the build's own mode in bold.

### Expansions
"Necesita 2 expansiones" beside the profession, race and mode, in soft text with a dotted underline: something to read, not one more choice. A click lists each expansion with what asks for it. The combinations of attributes are a note apart, because legendary gear has them all. The clean view names them in the line under the build's name, and on a phone they go in "Menú". Always by name, never with the expansions' logos. A build that needs none says nothing.

### Attributes
A raised number is green, with the icon of what raises it beside its name, which says on hover what it is and how much it gives; "Activo ahora" lists each source and its gain. After a change, the difference shows beside the number for 1.8 seconds.

**Según la situación:** under that, a list of what the chosen traits give only at times, such as against burning foes or in berserk mode, with what it would add. A click turns one on, with a green outline, and the numbers count it. What stacks counts with all its stacks, traits that share a situation go together, and of the parts of the health only one can be on. The clean view shows only the ones that are on, in "Activo ahora".

The title has a dotted underline when the number of some trait isn't sure, and says which on hover.

### Boons, special effects and conditions
Icons without names over the utility skills, as in the game: special effects on top, then boons, and below them the conditions that the build inflicts, in the game's own red. A row fits the twelve boons, except on a phone, where they split into even rows, and there is always room for three rows, so that the bar doesn't move. Conditions keep one order, the five that hurt first. With more than twelve, their icons shrink to stay in one row.
- **The build gives it:** full colour. **Only the group could:** grey and dim, and only if it changes the attributes and the build has a weapon or a skill.
- **Active:** a green ring, with the stacks of might in the corner. Hovered or open: a gold ring.

Hovering sums up what gives one; a click opens a chooser panel. A boon that changes the attributes has its switch at the top, with a slider for might. Then each source: name and place, trigger, who gets it and how often, and at the right the amount, "8 s → 12 s", with the better one and its reason in green.

A condition that hurts says at the top what each stack does every second with the attributes of now, and under it the traits that change it. There is no total: it would depend on the fight.

**Lit:** while a boon is hovered or its panel is open, the traits, skills and gear that give it have a green ring and glow. What gives it can be out of sight: then the buttons that lead there have a dashed ring in light blue, without a glow, such as the other weapon set, an attunement, a kit, a form, a legend, a key with a list, or the "Rasgos" or "Equipo" tab. Green wins when a button does both. The text of each source says the way too, such as "Símbolo de presteza (Báculo, set 2)". Nothing moves.

### Downed
"Abatido", over the switch of land and water, puts the profession's four downed skills in the weapon bar, and the same button takes them away. Meanwhile the keys and the other skills are dimmed, since they can't be used. Boons, conditions and attributes stay as they were.

### Details
A box on hover, after 150 ms (none between neighbours), or on keyboard focus. After a click it waits for the pointer to move. It closes with what it is about, and doesn't open over a chooser that a click has just opened. It goes beside an open chooser when there is room, and over what is in the skill bar, so that it doesn't cover its neighbours. On touch, a bottom sheet for what isn't a chooser: a tap never changes the build, and what a click would do is a button at the foot of the sheet ("Elegir", "Quitar de la build", "Usar"). Green facts are the ones the build changes, with the trait that does it below. A skill with a chain has all its steps as icons on top, the current one with a gold ring; on touch, a tap on one of them goes to it, and so does the button at the foot ("Pasar a …"). The mech's key has the mech's attributes in a second column, below the rest on a phone.

### Clean view
The build as one picture for videos and screenshots: painted strips on the left, gear and attributes on sheets, every skill bar below. It's drawn at 1600 × 900 and scaled to the window, so it looks the same everywhere, and in a taller window it stays in the middle; under 1100 pixels wide it stacks like the phone layout. There are always three strips, and one that isn't chosen is a quiet empty panel; the rest of what isn't chosen is left out. The profession's keys go in a line under the strips, without the attunements, and "en uso" in green marks the weapon set and legend that the numbers are for. An elementalist's weapon sets say the attunement of their skills after the name: "Fuego en uso" in green, or "Fuego" in soft ink on the set that isn't in use, and both for a weaver, "Agua y fuego". Letters are bigger than in the editor: at 1080p, about 24px for names and numbers and 21px under them (20px under the skills when there are four bars). A build that doesn't fit gets the editor's sizes (`data-dense`), with the name of a combination of one or two pieces beside them, and if that isn't enough the whole picture shrinks (`--shrink`). The gear says each combination of attributes once, over the icons of its pieces, then runes, relic, infusions, each set's sigils, and the food and enhancement. Only the chosen traits are named, and the next steps of a skill are small icons under it. Nothing in it changes the build, and the exit button fades while the mouse rests. The exit button and the key labels keep their size when the picture shrinks, and on a phone the header stays on top.

### Buttons, segments and tabs
- **Button:** `panel` with an `edge` border; `raised` with a gold border on hover; 45% opacity when disabled.
- **Segments:** joined buttons for one choice out of a few. The active one is `raised`, bold, with a gold border. The language switch (ES/EN) is a small one at the end of the header; on phones it's in "Menú" once there is a build.
- **Tabs:** plain bold text; the open one sits on the red brush stroke.
- **Focus:** a 2px gold outline on everything.

### Notices and undo
- **Damaged link:** a line with a red border under the header, that names the parts that are missing, with a button to see them and "Cerrar". It goes away with the first change.
- **Undo and redo:** two arrows in the header, words in the phone's menu. They open the view where the change is, and a screen reader hears what it was. Nothing asks for confirmation.
- **What a change takes away** without being asked, such as race skills in PvP, is said once in a line over the skill bar (`.line.taken`), with "Deshacer". On a computer it goes in the attributes' column, clear of the traits. It covers what is there instead of moving it, and goes away with the next change.
- **Nueva build:** a chooser with both ways to start: from scratch, in the same game mode, or from a game code. The field for a code takes it with any text around, or a link of the site; what isn't one is said under it. On the first screen it sits beside the title; on a phone, "Usar un código" is there instead and opens it as a sheet. From scratch empties only the profession on screen, and the first screen offers to bring it back ("Recuperar").
- **Back:** on a phone, the browser's Back closes the open sheet, and everywhere it leaves the clean view (`src/back.ts`). It never undoes a change.
- **Saved builds:** each profession keeps its build until the page is closed or reloaded, and the text says so. A profession with a saved build says "Seguir con tu build" on the first screen.

### Keyboard
Each trait tier is one Tab stop, as each list of options is, at the chosen trait, and arrows move around the strip. The first stop of the page is a button to skip to the skill bar, only seen with the focus. Enter on a piece of gear goes to its options, and Escape back to it. When the screen changes, the focus goes to its title; when a chooser closes, back to its button.

### Motion
Short and only to explain: a chooser rises (0.18s), a sheet slides up (0.28s), water tints the page (0.5s). Easing is `cubic-bezier(0.16, 1, 0.3, 1)`. With reduced motion, nothing moves.

### Artwork and logo
- Official paintings and icons from `render.guildwars2.com`, or the Spanish wiki for the few it lacks. They load from there and aren't stored here.
- Interface marks (plus, arrow, land, water) are our own line SVGs.
- The preview card of shared links (`public/card.png`) has only our logo and name, since the game's art isn't stored here.
- The logo is our own vector: a T of three trait nodes that is also a sword, with a gem in the profession's colour, red when there is none (`Logo.tsx`, `public/favicon.svg`).

## Do's and Don'ts

### Do:
- **Do** count and highlight only what is active, and dim what isn't.
- **Do** show the source's icon beside any number that is raised.
- **Do** open every new choice with the existing chooser, so it becomes a sheet on phones by itself.
- **Do** put the arrow on every skill that can be changed, and only on those.
- **Do** write the name of every trait, skill and piece on the page, not only on hover. The only exception, for lack of room, is the slim row of skills on phones.

### Don't:
- **Don't** add a light theme.
- **Don't** use the profession colour on text, panels or buttons.
- **Don't** explain how a profession or the game works, such as what F1 does for a ranger. People come to see how a build works, so a note only says something about this build or about using the editor.
- **Don't** put text under 15px anywhere new.
- **Don't** use AI-generated images, the game's logos or the dragon emblem.
- **Don't** replace the icon choosers with a page of stacked selects.
