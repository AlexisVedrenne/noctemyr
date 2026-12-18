# Sounds

Every file here can be redistributed with Noctaris. Before adding one, check its license: **CC0** or **CC-BY** (credit added below and in `NOTICE.md`) only. Free-download sites whose license forbids redistributing the file itself (Pixabay, Mixkit, most "royalty-free" packs) are not allowed.

Files were cut, joined, normalized (peak −1 dB, short fades) and encoded to MP3 for the widest browser support.

| File | Source | Author | License |
|------|--------|--------|---------|
| `door/wood-open.mp3` | `doorOpen_1.ogg`, [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `door/wood-close.mp3` | `doorClose_1.ogg`, same pack | Kenney | CC0 |
| `door/metal-open.mp3` | `metal_open_01.ogg`, [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) | OpenGameArt | CC0 |
| `door/metal-close.mp3` | `metal_close_01.ogg`, same pack | OpenGameArt | CC0 |
| `door/cell-open.mp3` | `lock_open_01.ogg`, same pack | OpenGameArt | CC0 |
| `door/cell-close.mp3` | `metal_slam_01.ogg` (same pack) followed by `metalClick.ogg` (Kenney, 50 RPG sound effects) | OpenGameArt, Kenney | CC0 |
| `door/stone-open.mp3` | `stone_door.ogg`, [Stone Door](https://opengameart.org/content/stone-door) | OpenGameArt | CC0 |
| `door/stone-close.mp3` | `boulder_drop.ogg`, [Moving Boulder](https://opengameart.org/content/moving-boulder) | yosoychiro | CC0 |
| `dice/roll.mp3` | `dice-throw-3.ogg`, [54 Casino sound effects](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips) | Kenney | CC0 |
| `weather/thunder.mp3` | Excerpt 10:41–10:53 of [Thunder / Lightning Ambience – Field Recording](https://opengameart.org/content/thunder-lightning-ambience-field-recording), trimmed with fades | Gregor Quendel | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Not files, generated in the browser (`src/audio/`): the magic door (`doorSynth.ts`), every weather ambience loop (`weatherSynth.ts`), and the interface sounds, ambiances and pings (`src/ambiances/soundEngine.ts`, `usePingSound`).

Door file names: `{preset}-open.mp3` / `{preset}-close.mp3` (presets `wood`, `metal`, `stone`, `cell`; `magic` is generated). A missing file is silently skipped.
