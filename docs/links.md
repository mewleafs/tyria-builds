# Build links

A TyriaBuilds link holds the whole build. Nothing is stored on a server, so anyone can make a link by hand or with a program, and it opens in the editor like any other.

```
https://tyriabuilds.com/#Guardian.1.3.16-hm-i5-hp-1a-hd-gy-h0-r-1j3-1ez-1ib.4--a-3-70u-729-nfg-70c-n4d-----izr-j6s-izr-j6s..4h-4h-4h-4h-4h-4h-4h-4h-4h-4h-4h-4h--4h---4h-4h..j5w-6.1-i.25a1
```

A link opens in Spanish, or in the language that the visitor chose before. To open it in English, put `?lang=en` before the `#`: `https://tyriabuilds.com/?lang=en#Thief.1`. `?lang=es` always opens in Spanish.

## Format

```
#<Profession>.1.<race>.<specializations>.<land>.<water>.<stats>.<exotic>.<runes>.<infusions>.<relic>.<morphs>.<familiar>.<mode>.<pvp>.<versions>
```

- `1` is the version of the format. TyriaBuilds is in open beta: the format can grow, but links made since then keep working. This page always describes the current one.
- Dots separate sections, and dashes separate the values of a section.
- Numbers are in **base 36**, in lower case: `161` is `4h`.
- An empty value means that nothing is chosen. Empty values at the end of a section can be left out, and so can empty sections at the end of the link: `#Thief.1` is a thief with nothing chosen.
- `4h~12` is `4h` twelve times in a row. It only saves space: writing each one out works too, up to 40 values in a run.
- A value that doesn't exist, or doesn't fit in its place, is ignored without an error. Open the link to check it.

| Section | Values, in order |
|---|---|
| Profession | `Guardian`, `Warrior`, `Engineer`, `Ranger`, `Thief`, `Elementalist`, `Mesmer`, `Necromancer` or `Revenant`, as written here |
| Race | One number from [Races](#races) |
| Specializations | Three times: specialization ID and its three major traits, one of each tier. An elite specialization only fits in the third place |
| Land | 17 values, see [Loadouts](#loadouts) |
| Water | The same 17 values, for underwater |
| Stats | The stat combination of each piece, in the order of [Gear places](#gear-places) |
| Exotic | `1` for each exotic piece, in the same order as the stats. The rest are ascended, or legendary, which gives the same |
| Runes | Rune ID and how many, once for each different rune. Six in all |
| Infusions | A number from [Infusions](#infusions) and how many, once for each different attribute. 18 in all, and only ascended pieces have room for them |
| Relic | Relic ID |
| Morphs | Only for the engineer's Amalgam: the IDs of the skills in F2, F3 and F4 |
| Familiar | Only for the elementalist's Evoker: `1` fire, `2` water, `3` air, `4` earth |
| Mode | Empty for PvE, `1` PvP, `2` WvW |
| PvP | The gear that PvP uses: amulet ID, rune ID, relic ID and four sigils, two for each weapon set. Stats, exotic, runes, infusions, relic and the sigils of the loadouts only count in PvE and WvW |
| Versions | Only for the ranger's hammer without Untamed: the IDs of the unleashed skills picked in place of the usual ones: 63335 (skill 2), 63197 (3), 63131 (4) and 63208 (5), in any order |

### Loadouts

| Values | What goes there |
|---|---|
| 1 to 4 | Weapons: main hand and off hand of the first set, then of the second, as numbers from [Weapons](#weapons). A two-handed weapon goes in the main hand and leaves the off hand empty, and so does every underwater weapon |
| 5 to 9 | Healing skill, three utility skills and elite skill. Empty for revenants |
| 10 and 11 | Revenants only: the two legends. The number is the end of the legend's ID, so `Legend3` is `3` |
| 12 and 13 | Rangers only: the two pets |
| 14 to 17 | Sigils: two for the first weapon set, then two for the second. With two weapons, the first sigil is on the main hand and the second on the off hand |

### Races

`1` Asura, `2` Charr, `3` Human, `4` Norn, `5` Sylvari

### Weapons

`1` Axe, `2` Dagger, `3` Focus, `4` Greatsword, `5` Hammer, `6` Longbow, `7` Mace, `8` Pistol, `9` Rifle, `a` Scepter, `b` Shield, `c` Shortbow, `d` Spear, `e` Speargun, `f` Staff, `g` Sword, `h` Torch, `i` Trident, `j` Warhorn

### Infusions

`1` Power, `2` Precision, `3` Toughness, `4` Vitality, `5` ConditionDamage, `6` ConditionDuration, `7` BoonDuration, `8` Healing

Each one adds 5. `ConditionDuration` is expertise and `BoonDuration` is concentration.

### Gear places

1. Helm
2. Shoulders
3. Coat
4. Gloves
5. Leggings
6. Boots
7. Back
8. Accessory1
9. Accessory2
10. Amulet
11. Ring1
12. Ring2
13. HelmAquatic
14. main1
15. off1
16. water1
17. main2
18. off2
19. water2

`main1` and `off1` are the weapons of the first land set, and `water1` is the first underwater weapon.

## Where the IDs are

They are the official Guild Wars 2 API's. The site serves the same data that it uses, with names in Spanish (`es`) or English (`en`):

| File | What it has |
|---|---|
| `https://tyriabuilds.com/data/en/professions/<Profession>.json` | `specializations` (with their `major_traits`, three for each tier in order), `traits`, `skills`, `profession.weapons` (what each weapon can be), `profession.skills` (which slot each skill goes in), `legends`, `pets`, `races` |
| `https://tyriabuilds.com/data/en/gear.json` | `stats`, `runes`, `sigils`, `relics` |
| `https://tyriabuilds.com/data/pvp.json` | PvP's `amulets`, `runes` and `sigils`, with other IDs, in both languages. Its relics are those of `gear.json`, except `missingRelics` |

A skill with a `specialization` needs that elite specialization in the third place. One with `NoUnderwater` among its `flags` doesn't work underwater. PvP has no race skills and no underwater combat.

## Example

This JavaScript makes the link at the top of the page.

```js
const section = (values) => values.map((v) => (v ? v.toString(36) : '')).join('-').replace(/-+$/, '')
const berserker = 161

const link = 'https://tyriabuilds.com/#' + [
  'Guardian',
  1,
  section([3]), // Human
  section([
    42, 634, 653, 637, // Zeal: Fiery Wrath, Zealous Blade, Shattered Aegis
    46, 625, 610, 612, // Virtues
    27, 1983, 1835, 1955, // Dragonhunter
  ]),
  section([
    4, 0, 10, 3, // Greatsword; scepter and focus
    9102, 9153, 30364, 9084, 29965, // Healing, utilities and elite
    0, 0, // No legends
    0, 0, // No pets
    24615, 24868, 24615, 24868, // Sigils of Force and Impact in both sets
  ]),
  '', // Nothing underwater
  section([
    ...Array(12).fill(berserker), // Armour and trinkets
    0, // Breather
    berserker, 0, 0, // Greatsword
    berserker, berserker, 0, // Scepter and focus
  ]),
  '', // Nothing exotic
  section([24836, 6]), // Six runes of the Scholar
  section([1, 18]), // 18 power infusions
  section([100153]), // Relic of Fractal
].join('.')
```
