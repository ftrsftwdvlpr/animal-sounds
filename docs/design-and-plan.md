# Animal Sounds: design and plan

Approved 2026-12-30.

## What it is
A website of animals that have a real recording. Press a button, hear the animal. Save favourites to a soundboard, download sounds, read a fun fact. General audience.

## Decisions
- **Only animals with a free (CC0 / CC BY) recording.** No placeholders, no synthesised sounds.
- **Files are stored locally** (`sounds/`, `photos/`). Loading live from other sites was rejected: slower, fragile, rate limited.
- **Plain HTML, CSS and JS, no build step.** Must work by double-clicking `index.html`, so no ES modules and no `fetch`; data is a script, `data.js`.
- White by default. Dark mode is a toggle and is remembered.
- "Save" = add to soundboard (localStorage). "Download" = get the MP3.
- Roomy layout, system font, press feedback on pointer-down, reduced motion / transparency / contrast respected.

## Files
| File | Job |
|---|---|
| `index.html` | Page shell |
| `styles.css` | Look, light and dark |
| `data.js` | `window.ANIMALS`: id, name, latin, group, fact, factSource, sound credit, photo credit |
| `app.js` | Views, playback, search, saving, theme |
| `tests/` | Data and browser checks |

## Tasks
1. Collect recordings: download candidates, score each with an audio classifier, trim and level the best.
2. Collect photos: pick by eye from free, species-verified candidates.
3. Write one fact per animal and check it against a source.
4. Build the site.
5. Test in a real browser: every sound plays, save survives reload, dark mode, search, keyboard, phone width.

## Failure cases to test
- Pressing a second animal while one is playing: first stops.
- Pressing the same animal again: it stops.
- Search with no match: clear message and a way back.
- Empty soundboard: explains how to fill it.
- Browser storage blocked or corrupt: site still works.

## As built
- 73 animals. Zebra, leopard, water buffalo and harbor seal were left out: their only free recordings were too poor.
- Sounds come from iNaturalist and Wikimedia Commons. Each clip was scored by an audio classifier, and doubtful ones were checked by spectrogram. Nobody has listened to them all yet.
- `offline/` holds a copy of each sound so that Download works when the page is opened by double-clicking. If you replace a file in `sounds/`, its copy in `offline/` must be remade too.
- To run the browser checks, see the top of `tests/browser-check.mjs`.
