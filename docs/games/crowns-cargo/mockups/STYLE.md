# Crowns & Cargo: style

**The idea in one line:** a coloured engraving that came alive in evening light. Forms are modelled and lit like a painting, then inked: sepia contours, hatching in the shadows, paper grain over everything.

## Palette

| Name | Hex | Use | Contrast |
|---|---|---|---|
| Ink | `#2b1a10` | body text, contours | 10.0 to 13.9 on parchment, 8.9 to 10.8 on cream enamel |
| Soft ink | `#5a3d26` | captions, in italics | 5.9 to 8.2 on parchment |
| Parchment | `#ecddb9` | panels (`paper.webp`) | ground |
| Vermilion | `#a82c1a` | the chosen thing, Buy, Set Sail, the route | cream text on red enamel 5.0 to 5.9 |
| Deep sea | `#1f4a5c` | our side, Sell, Pause | cream text on blue enamel 7.5 to 8.8 |
| Brass | `#e2ad4c` | rims, frames, scrolls. Never text on parchment | `#ffe0a0` on walnut 7.5 to 13.8 |
| Walnut | `#2c1a10` | top bar, command deck | `#fff3d6` text 8.7 to 16.0 |
| Price rising / falling | `#8f2717` / `#1d5a4c` | trend, always with the word and the number | 5.1 / 4.8 at the darkest parchment |

Values were measured on the baked textures: darkest 2 % to lightest 2 % of the pixels.

## Type

Palatino stack (`Palatino Linotype, Palatino, Iowan Old Style, Book Antiqua, Georgia, serif`), system fonts only. Bold for names, prices and actions; italic for remarks and places we have only heard of. Lining, tabular figures for money. Never under 14 px. No spaced-out capitals.

## Line and light

- **One sun.** Low, warm, from the upper left. Shadows are cool violet, never black. Port, battle, captain, goods and frames all obey it.
- **Contours** are sepia, 1 to 2 px, thinner and paler with distance. No uniform dark outline.
- **Hatching** sits only in shadow. Line width follows darkness; lines bend with the form; a second direction comes in the deepest parts.
- **Colour** is broken into small brush patches before the ink goes on. Pigment is uneven; distance fades to warm haze.
- **Sea**: deep blue-green with pale crests in the world; darker away from the coasts on the chart, with level strokes along the shore.

## Components

- **Panel**: parchment in a walnut moulding, brass beads, a rosette on each corner (`frame.webp`, nine-slice 72). Keep text 12 px clear of the rosettes.
- **Button**: enamel plate in a brass rim (nine-slice 30). Red for the main act (one per view, plus Buy), blue for our side and Sell, cream for the rest, dull bronze when not available. At least 44 px.
- **Sign**: cream plate on a brass pole that ends in a red bead on the building it opens. On phones the signs become a 3 by 2 grid.
- **Port tag**: blue for where we are, red for where we go, cream for open ports, dashed italic for ports we have only heard of.
- **Ship plate**: name, Hull (red), Sails (cream). Red plate and a brass arc on the water mark the target.
- **Motion**: swell, roll, smoke, one exchange of fire on a 9.5 second loop. Pause stops the battle; Stop motion stops the movement; `prefers-reduced-motion` starts it stopped.

## What makes it ours

- **The home-waters chart.** Directions are true to a normal map, distances shrink away from Europe, so a voyage to London and one to Nagasaki fit on one sheet.
- **Pasted sheets.** The unknown is blank paper glued over the chart, with a guessed coast in dots. Opening a region lifts a sheet.
- **The crown** marks the coin, the flag, the north of the rose and the cartouche.
- **Everything is modelled**, then engraved by the same code, so ships, towns, goods and people belong together.

## Content rules

People are drawn as individuals at work, fully dressed, with varied faces. No costume jokes, no "exotic" decoration, no sea monsters over real peoples' coasts. Pirates are known by ships and a broken-hourglass flag, never by nation. The buildings of Lisbon are free compositions: castle, cathedral, river palace and river tower stand closer together than in life.

## How the art is made

`art-source/` holds the whole tool: a small software renderer with an engraving finish (`engine.mjs`, `bake.mjs`), ships (`ships.mjs`), Lisbon (`harbour.mjs`), the captain (`portrait.mjs`), chart (`geo.mjs`, `chart.mjs`), battle (`battle.mjs`), goods and signs (`ornaments.mjs`), frames and buttons (`carving.mjs`). `node bake-all.mjs <empty work folder>` rebuilds `art/` in under two minutes. No packages, no outside pictures.
