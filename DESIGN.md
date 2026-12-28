---
name: TyriaBuilds
description: The look of the build editor, approved by the owner on 2026-12-28
---

# Design

A build is a path lit across the game's own paintings. The values live in `src/styles.css`; this file says what they are for.

## Colour
- The profession colours the whole page. `data-profession` on `<html>` sets a hue (`--h`) and a strength (`--c`), and every colour except the text (`--ink`) derives from them in OKLCH.
- `--band` masthead, `--ground` page, `--panel` surfaces, `--raised` hover, `--edge` field borders, `--line` dividers.
- `--bright` means chosen or focused, never decoration.
- Always dark: it is used with the game open next to it. Text keeps at least 7:1 on every profession's plain surfaces.

## Type
- Alegreya Sans for the interface, never under 15px, so it can be read in a video.
- Alegreya for the wordmark and the specialization names only.

## Signature
- Each chosen specialization is a strip of its official painting, faded into the ground under the traits. A `--bright` line joins the fixed trait to the chosen one.
- Names always show next to or under their icon. Details open on hover, keyboard focus, or as a bottom sheet on touch.

## Components
- Empty states offer the choices directly, without opening a menu.
- Selects, buttons and pressed buttons are standard controls. Radius 6px, icons 4px.
- Traits that weren't chosen are dimmed, not hidden.

## Artwork
- Official icons and paintings from `render.guildwars2.com`, or from the Spanish wiki for the few it lacks. No AI-generated images.
- The logo is a vector T of five hexagons, like a build's trait nodes (`src/components/Logo.tsx`, `public/favicon.svg`).

## Layout
- Wide: specializations, weapons and skills, then gear in three columns, with the attributes always in view at the side. Under 80rem the attributes go below; under 60rem each specialization becomes a banner over its traits; under 40rem everything stacks.
