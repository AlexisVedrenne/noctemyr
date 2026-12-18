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

Bundled in `frontend/public/sounds/` (doors, weather, dice).

> **To complete before the first public release:** origin and license of each file. Any file whose license cannot be established will be replaced by a CC0 / CC-BY or synthesized sound.

Interface sounds, ambiances, pings and the generative home music are synthesized in the browser (Web Audio) and contain no recorded audio.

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
| AutoMapper 16 | RPL-1.5 or commercial (Lucky Penny Software) — **to be replaced before the first public release**, see `documents/open-source.md` |
