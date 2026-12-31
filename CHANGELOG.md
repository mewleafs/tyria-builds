# Changelog

What is done, newest first. What is left lives in `BACKLOG.md`.

## 2026-12-31

- The conditions that a build inflicts, in a row of their own under the boons: what gives each one, where it is, what triggers it, its stacks and its time with the build's own expertise and traits. For the ones that hurt, also the damage of each stack with the attributes of now, moving or still for torment, and the traits that change it. Skills, traits, combos, relics, sigils and food count, and what goes on yourself doesn't. Looking at one marks where it comes from, as with the boons.
- Downed skills, with the "Abatido" button beside land and water: the four of each profession, on land and underwater, and the thief's other one while invisible. Their conditions don't count for the build, and the clean view doesn't show them.
- With the bar a bit taller, the traits still fit in the same windows as before.
- The mech's attributes, in the details of its key (F4) with Mechanist chosen: power, precision, toughness, vitality, health, critical chance, ferocity, critical damage, condition damage, expertise, concentration and healing power. They follow the gear, the traits and the game mode, and what a trait raises is green and says which one.
- Looking at a boon now also marks where it is when its button isn't in sight. Green, as before: this gives it. Dashed light blue: what gives it is inside or behind this, such as the other weapon set, an attunement, a kit, a shroud, a legend, or the "Rasgos" or "Equipo" tab. Each source says the way there, such as "Símbolo de presteza (Báculo, set 2)".
- Which expansions a build needs, beside its mode, and what asks for each one: elite specializations, weapons, revenant, relics, pets, and as a note apart the combinations of attributes. The clean view says it too, and on a phone it's in "Menú".
- "Según la situación", under the attributes: what 38 traits give only at times that no boon or form tells, such as against burning foes, in berserk mode or with little health. A click turns each one on, and the numbers count it. Before, the panel only named those traits.
- Flow of Time's critical chance counts while alacrity is active, and Be Quick or Be Killed's power and precision while quickness is.
- Food that gives boons, such as might on a critical hit, is one more source, with its chance.
- Each relic shows its numbers in PvE, PvP and WvW, where they aren't the same. Before, a note only said that some changed.
- The boons and conditions that a trait adds to a skill are the ones of the game mode, also where only one mode has them, such as Cloudburst, Shadestep, Life of the Party and Martial Cadence.
- Skills that a trait changes for another one show the new one, such as Glacial Blow's, and only count with the trait. A necromancer without an elite specialization has the right shroud skills underwater.
- 56 of the elementalist's weapon skills, such as Healing Rain, say their attunement, which the API leaves out.
- `npm run data` compares both languages: the API gives about ten skills another kind, slot or specialization in one than in the other, and now both keep the same. The same goes for each profession's list of skills, which on 2026-12-31 came without the revenant's Reaver's Rage in Spanish.

## 2026-12-30

- Jade bot cores, optional, in the gear under the food and the enhancement: ten tiers, from +100 to +235 vitality, which is 1000 to 2350 health. They only count in PvE, as in the game. The clean view shows the core and links keep it; the ones from before don't change.

## 2026-12-28

Open beta: the editor is published at tyriabuilds.com. From here on, links keep working.

### The editor
- What thirteen traits add to skills shows only the numbers of the game mode, such as Enhanced Capacity Storage Unit, Sand Savant and Spectacular Sphere. Before, the PvE, PvP and WvW ones came together. Eclipse on Natural Convergence still shows two: nobody says whose they are.
- Links know when they were cut or changed: two more characters hold their length and a check, so a cut at any place or a changed character always shows the notice. Before, some cuts opened as another build without a word. The links from before open the same. `docs/links.md` says how to make both.
- The clean view says the attunement of an elementalist's weapon skills beside each set, such as "Fuego en uso", and both for a weaver.
- On a phone, the first screen has "Usar un código" beside the title, in place of a field below the nine professions.
- The page no longer goes blank after an update of the site. The browser could mix the new code with the game data it had kept from before; now each version asks for its own data. If something else fails, a message with a "Recargar" button shows instead of an empty page, and the build stays in the address.
- Food and enhancements (sharpening stones, oils, crystals and potions), optional, in the gear under the infusions:
  - The attributes count the points they always give and the ones they convert. What depends on the fight, such as power on a kill, is only text.
  - The lists have the level 80 ones, searchable by name or effect: ascended dishes first, and potions against one type of enemy last.
  - The clean view shows them, and links keep them; the ones from before don't change. PvP has none, and the game's build codes don't carry them.
- After a third design critique, the first of a series of rounds of critique and fixes:
  - Searching skills, runes and relics also looks in the lines under the description, such as "quemadura".
  - Damage has a number with engineer kits, conjured weapons and profession keys. Where the strength isn't known, it says what it multiplies, such as "×1,2".
  - Details close with the chooser they came from, and no longer open over a chooser opened by a quick click.
  - The first combination picked for the gear no longer moves the list, and in a low window the list starts higher.
  - "Usar" no longer covers the boons, nor the end of a long name on a phone.
  - With the keyboard, a list of options is one stop, with arrows inside. Choosing a specialization goes on to its traits, and a skill of the phone's slim row to the same skill in the whole bar.
  - The way out of a shroud or another form was under the skills on most phones, and now works.
  - A game code can be pasted with text around, and so can a link of the site. A text without a code says so. On a computer the field is at the top of the first screen, which also warns about what a code doesn't hold.
  - What a trait adds to a skill shows the number of the game mode instead of the ones of every mode, except in a few skills.
  - "Nueva build" stays in the same game mode.
  - After a click, details wait for the pointer to move before opening for what the click brought under it.
  - The untamed's keys no longer move when unleashing, and "Esquiva" no longer covers its skill's name.
  - At 200% zoom the skill bar goes with the page. With the system's high contrast, what is chosen has an outline.
  - The clean view always fits: with four or more combinations of attributes, the skills went out of the picture.
  - "Todo el equipo" only shows a combination as chosen when every piece has it. With one piece, it said so for all and then refused to apply it.
  - The gear's options start from the top for each piece. With the keyboard, a piece leads to its options, and Escape goes back to it.
  - A double click on an option no longer changes the trait behind it, and on a trait it counts as one.
  - A chosen trait's details on a phone say "Quitar de la build".
  - Runes add up "curación" and "poder de curación", which are the same attribute, so a search finds them all.
  - Long details go beside their trait instead of over it. A tablet held sideways has bigger buttons.
  - If the other language can't load, the build stays on screen. A shared build loads its data in one step less.
  - The mirage has "Emboscada" with a dagger and a rifle too: the API leaves those two out of the trait.
  - With the keyboard, any specialization can be chosen in an empty strip, and the focus isn't lost when a button goes away or turns off.
  - On a tablet held sideways, choosing a piece of gear brings its options into view, which were under the skill bar.
  - The untamed's keys stay in one row on a phone. "Guardabosques" is whole on the first screen at any width.
  - Trait names of three lines no longer go under the chosen one, and laptops of 1366x768 show the three strips almost whole.
  - An antiquary could blank the whole page by going underwater. Now it works.
  - Changing the mode, race or elite specialization says which skills or legends it took away, with "Deshacer" beside it.
  - Undoing right after opening a link goes back to the build that was there, whole.
  - The notice of a cut link no longer names only some of the missing parts, and warns that the last of what was read may be wrong.
  - Pasting a code or a link no longer leaves the page scrolled to the bottom.
  - The name of a form with two bars, such as the galeshot's, isn't covered by its buttons, and long trait names don't overlap on phones held sideways.
  - Longer words can break, such as "reconstrucción". Changes in the attributes cover less of a long name on a laptop.
  - A skill, legend or pet that is already in another place can be picked: the two change places. Before, a search said that it didn't exist.
  - Each legend says which skills it brings before choosing it.
  - The clean view says when the numbers are for a shroud or another form.
  - A new build reloads well before anything is chosen, since its address says its version.
  - Lines that had only a number now say that it's the damage to a defiance bar, and wells say "Pozo" in Spanish.
- Ambush and stealth are states of their own, each with a button beside the profession's keys:
  - An untamed's "Unleash Ranger" now changes only the hammer's skills 2 to 5, as in the game, and "Emboscada" shows the ambush that replaces skill 1, with any weapon. Before, one button did both.
  - Thieves have "Sigilo", with the stealth attack of each weapon, on land and underwater. A deadeye sees the malicious versions. The data now has the ones it lacked, such as Backstab.
  - Rangers with a land spear have "Sigilo" too: it changes skills 2 to 5.
  - The boons and effects of these skills say the state they need instead of only the weapon.
- After a second design critique:
  - On a phone, Back closes the open sheet or the clean view instead of leaving the build.
  - After "Nueva build", the first screen offers to bring the build back. Undo and redo are two arrows in the header, and open the view where the change is. A game code is pasted in "Nueva build", no longer in "Compartir".
  - A damaged link says which parts are missing, with a button to see them.
  - The text about each profession's build says that it's kept only until the page is closed or reloaded.
  - A piece's options start with what it has now, and a weapon opens on its attributes, with "Cambiar arma" for the list. Skills 7 to 9 can be searched by name or effect.
  - Details no longer cover the chooser or the boons they are about. On a phone, a tap on a skill of the slim row opens its details, and a chain has a button for its next step.
  - The three specializations show in windows from 1280 × 640, names over the paintings are easier to read, and long words break in better places.
  - With the keyboard, the focus never hides behind the skill bar, and comes back to its button after a sheet.
  - The clean view shows the pets closer, names each set of sigils by its weapons, and keeps "Salir" and the keys readable when it shrinks.
- The phone's vertical traits also show on wider windows held upright, such as a tablet, up to 56rem. Before, they stopped at 40rem.
- In a window taller than a screen, the clean view stays in the middle instead of stretching.
- The clean view has bigger letters, for videos watched on a phone. The gear says each combination of attributes once, over the icons of its pieces, instead of repeating it on every one. A build that doesn't fit, such as one with many boons on, gets smaller letters.
- The browser tab starts with the build's name, to tell several apart.
- Words are separated by commas, parentheses or "|", no longer by dots.
- After a design critique of the whole editor:
  - On a phone, a tap on a trait only opens its details, with "Elegir" or "Quitar" inside. The same goes for the keys that change the bar, with "Usar". Buttons and fields are at least 40 pixels high.
  - "Nueva build" and the logo keep the builds of the other professions, and undoing brings back the one that was emptied. The first screen says which professions have one. There is redo: Ctrl+Y, or "Rehacer" in the phone's menu.
  - A link that was cut says that part of the build is missing, and stays in the address until the first change. A few cuts that leave a build that makes sense still go unnoticed. The error about a game code waits until it is pasted, and says where to copy it.
  - On low or narrow windows no trait's name is cut, the skill bar is lower, up to six profession keys fit in one row and the attributes stay in sight beside the gear.
  - The clean view always has three strips, leaves out what isn't chosen, shows the profession's keys and marks the weapon set and legend in use.
  - With the keyboard, each trait tier is one stop with arrows inside, a first button skips to the skill bar, and the focus stays in an open chooser and comes back after the clean view.
  - Core specializations follow the game's order. The button that empties a place says what it removes. Boons that only the group gives wait until there is a weapon or a skill.
  - Thousands always have their separator, a "%" never goes alone to the next line, and details don't repeat a line.
  - Details wait a moment before opening, so crossing the page doesn't open them. Shared links have a preview card, with our own logo.
- Wide screens no longer stretch the page, after feedback about it. It stops at 110rem (1760 pixels at the usual size) and stays in the middle, and on screens larger than 1080p everything grows with them, up to a quarter.
- The frame of a chosen trait stops at 15rem, and the spare width goes to the lines between traits, so that they stay in sight.
- Skill names of four lines no longer make the traits page a little taller than the window.
- Closer to the game on a phone, after feedback that it wasn't clear there:
  - Skills 1 to 0 are always in sight, in a slim row over the tabs of traits and gear. A tap opens the whole bar.
  - A line joins the chosen traits from left to right, as in the game. It goes between the columns, so it crosses no name. Each specialization is also about a quarter shorter, with its name and "Cambiar" in one row.
  - From 40rem wide, such as a tablet or a phone held sideways, traits are strips as on a computer.
  - The skills view follows the game's order: weapon sets side by side, then legends or pets, boons, the profession's keys and the ten skills together. Land and water go last. The way out of a form takes the row over the tabs, so nothing moves.
  - The header is about half as high: who it is and "Compartir". Undo, new build, mode, race, profession and language are in "Menú".
- Links are about half as long, and after the profession they only have letters and numbers. The ones from before still open, and turn into short ones. `docs/links.md` explains both formats: the long one is still the one to make links by hand.
- The skill bar keeps its size when a form such as berserk or a shroud opens: the room for its "Salir" strip and for longer skill names is always there. On wide screens the strip goes over the weapon sets, which no longer move. Only names of four lines, such as some of the firebrand's and the bladesworn's, still push it a little.
- The footer invites people to write with feedback or bugs.
- A ranger's hammer lets you pick the usual or the unleashed version of skills 2 to 5, one by one, unless the build is an untamed's. The link and the game's build code keep the choice. An untamed changes them all at once with "Unleash Ranger", which before only changed skill 1.
- The vindicator's Alliance Tactics is a plain switch: the red skills no longer show the blue ones as their next step, and the key itself goes back. Changing weapons leaves it as it is.
- Skills with a chain go through it. A click on a skill moves it to its next step, as in the game, in weapons, the radiant forge, kits, conjured weapons and shrouds; skills 6 to 0, such as mantras, do it with the small "Use" button. Dots on the icon say how many steps there are, and the details show the whole chain. The forge no longer has two bars.
- The clean view shows the next steps of each skill as small icons.
- Fixed: boons now count the third step of a chain, such as Lotus Strike, and the skills of a weapon that came with another elite specialization, such as an axe on a guardian who isn't a firebrand.
- Boons and special effects are icons over the utility skills, as in the game, so they are in sight in both tabs. They replace the Might slider and the Fury button: turning a boon on is at the top of its panel. A green ring marks the active ones, and the ones that only the group could give are dimmed.
- Special effects leave out what only one skill or trait does under its own name, such as Flame Wheel: its details already say it. The longest lists go from 20 to 9.
- The icons beside a raised attribute say what they are and how much they give. "Attributes" says on hover which traits aren't counted.
- The path between traits has no cuts: each chosen trait has one frame around its icon and name, fixed traits have a rim, and curves join them.
- Fewer explanations: the game modes and the attributes no longer carry notes under them. The notes about how the game works are gone too: the ranger's pet orders, the thief's stolen skill, the infusion slots of each piece and where PvP attributes come from.
- Boons in depth. Each one opens a panel with everything that gives it: the skill, key or event behind each trait ("With Shield of Courage (F3)", "On critical hits"), the weapon, legend, kit or form a skill comes from, who gets it when the game's text says it, and how often. Pointing at a boon lights up its traits and skills in the build.
- Each source shows its stacks and duration, before and after what the build improves, and which trait does it. What makes the boon itself stronger (might, protection and others) goes at the top.
- Relics and sigils count as sources of boons. Runes count in the durations.
- Special effects have their own list: auras, stealth, superspeed and each profession's own, such as Kalla's Fervor. The auras and stealth of combos are there too.
- A trait's changes in a tooltip say which trait makes them.
- Fixed: eleven skills and traits gave no boon because the API leaves theirs out, such as the harbinger's quickness (Deathly Haste).
- Each piece can be ascended or exotic, one by one or all at once. Attributes, armour and weapon damage follow, and exotic trinkets count with the exotic jewel of the same attributes.
- Infusions: an attribute and how many, up to the 18 that ascended gear has room for. Exotic pieces lower the limit.
- The first screen also asks for the game mode, with PvE chosen, and the races have their icons.
- Chosen traits are joined by one path along the whole specialization, as in the game.
- Empty specialization lines also show the ones already in use, dimmed, as the "Change" menu does. Picking one moves it.
- The address says when the page is in English (`?lang=en`), so a shared link opens in the language it was shared in.
- Copy a piece's rarity and attributes to all the armour, all the trinkets or all the weapons, with its rune or sigils.
- Each boon that the build gives says which skills and traits give it, and what triggers each trait. A trait that needs a kind of skill, a weapon, a combo, a condition or another boon (`NEEDS` in `src/boons.ts`) only counts when the build has it by itself. A combo takes a field and the right finisher, from two of its skills. Combos also count for the boons they give themselves (might, swiftness and regeneration), and their auras and other effects trigger the traits about them.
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
