# Third-party notices

Noctaris is licensed under the [AGPL-3.0-or-later](LICENSE). It bundles or depends on the third-party components below, each under its own license.

## Fonts

Bundled in `frontend/src/css/fonts/`.

| Font | License |
|------|---------|
| New Rocker | SIL Open Font License 1.1 (`OFL-NewRocker.txt`) |
| IBM Plex Mono | SIL Open Font License 1.1 (`OFL-IBMPlexMono.txt`) |
| Inter | SIL Open Font License 1.1 (`OFL-Inter.txt`) |
| Gloock | SIL Open Font License 1.1 (license file to add) |

## Sounds

Bundled in `frontend/public/sounds/` — full list with sources in [`frontend/public/sounds/README.md`](frontend/public/sounds/README.md).

- Doors (wood, metal, cell, stone) and dice: **CC0** — Kenney (www.kenney.nl), rubberduck, bonebrah, themightyglider (OpenGameArt).
- Thunder: **"Thunder / Lightning Ambience – Field Recording" by Gregor Quendel**, licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/), source https://opengameart.org/content/thunder-lightning-ambience-field-recording — excerpt (10:41–10:53), trimmed, faded and normalized.

The magic door, the weather ambience loops, the interface sounds, ambiances, pings and the generative home music are synthesized in the browser (Web Audio) and contain no recorded audio.

## Documentation images

The sample campaign shown in `docs/`, its screenshots and the README uses maps and portraits made by artists. They are not part of the app. Details and changes: [`docs/demo/CREDITS.md`](docs/demo/CREDITS.md).

- **Cartography by Dyson Logos** (https://dysonlogos.blog/), from his maps released under a free commercial licence with credit.
- Portraits by **Justin Nichol** (Flare Portrait Pack, GPL 3.0), and by **Kathrin Polikeit (Kitty)**, **Bora Orcal (bera)**, **Chris Wilson (Valkier)** and **Emilien Rotival (LordBob)** for The Battle for Wesnoth (GPL 2.0 or later).

## Game rules

The **5E (SRD 5.2.1)** game system (`frontend/src/game-systems/srd5e/`, `backend/Noctaris/GameSystems/Srd5e/`) uses game rules, terms, data and texts (the descriptions of features, feats, species traits and the 339 spells and the 330 creature stat blocks in `frontend/src/game-systems/srd5e/texts/`; spell and creature data in `srd5e/spells.ts`, `srd5e/creatures.ts`, `backend/Noctaris/GameSystems/Srd5eSpells.cs` and `Srd5eCreatures.cs`) of the System Reference Document 5.2.1, in English and in its official French version:

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Cette oeuvre inclut du matériel issu du System Reference Document 5.2.1 (« SRD 5.2.1 ») de Wizards of the Coast LLC, disponible à l'adresse https://www.dndbeyond.com/srd. Le SRD 5.2.1 est régi par la Licence Creative Commons Attribution 4.0 International, disponible à l'adresse https://creativecommons.org/licenses/by/4.0/legalcode.

## Main frontend libraries

| Library | License |
|---------|---------|
| Vue, Vue Router, Pinia, vue-i18n | MIT |
| Quasar, @quasar/extras | MIT (Material Design Icons: Apache-2.0 / OFL / MIT per icon set) |
| Pixi.js, pixi-viewport | MIT |
| @microsoft/signalr | MIT |
| TipTap | MIT |
| DOMPurify | MPL-2.0 or Apache-2.0 |
| marked, axios, zod | MIT |

Full list: `npx license-checker-rseidelsohn --production` in `frontend/` (all production dependencies are MIT, BSD, ISC, Apache-2.0, MPL-2.0 or Unlicense).

## Main backend libraries

| Library | License |
|---------|---------|
| ASP.NET Core, Entity Framework Core, SignalR, Microsoft.IdentityModel | MIT |
| Npgsql | PostgreSQL License |
| SkiaSharp | MIT |
| MailKit | MIT |
| StackExchange.Redis | MIT |
| Swashbuckle.AspNetCore | MIT |
| Riok.Mapperly | Apache-2.0 |
