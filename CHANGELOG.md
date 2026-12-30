# Changelog

What changes for the people who play and host, newest version first. The format follows
[Keep a Changelog](https://keepachangelog.com/). Until 1.0, a new version may change settings or data:
[back up](https://noctemyr.com/host/update-and-backup) before updating.

## [0.5.1] - 2026-12-30

- A player who walks past pillars or doorways no longer sees tokens blink: the server took them away the moment a wall
  hid them, then sent them back late.
- Pins: players can open the images and PDFs of a pin. The server refused them the file.
- Pins: a PDF shows itself, no longer the app inside its own window. A link opens it in a tab, for phones.

## [0.5.0] - 2026-12-30

- Shortcut bar (macros): attacks, spells, features, skills or any dice, in one click or one key, without opening the sheet.
  Everyone arranges their own, per character. It works in every game system, for the GM's tokens and on phones.
- On a phone, attacks take the target chosen in the Combat tab.
- A player's browser no longer receives the tokens their character cannot see: the server sends them as they come into
  view. Before, a player who knew where to look could find where every creature was.
- In English, the last French texts are gone: refusals of a paused game, dice errors, initiative in the chat, import
  warnings, and the conditions every instance starts with. A condition you renamed keeps your name.
- Demo: a last save of the explored map no longer fails in the background when the table closes.
- A new account gets its character types in its own language. Existing accounts keep theirs.
- Roofs: double-click in a room closed by walls and the roof takes its shape. If the room is open, the wall ends to join
  light up.
- A click on a token inside the zone of a pin selects the token; the pin no longer opens instead.
- Vestigia and Les Cendres: damage takes HP off a monster whose sheet was never edited, and a player's damage on a
  monster no longer sends a refused request: it is said in the chat, the GM takes it off.

## [0.4.9] - 2026-12-30

- A level without an image: the GM sees the walls they draw, and night and clouds show there too.
- Going from a level with an image to one without no longer leaves the first image on the screen.
- Combat: the button to target an opponent is always shown in the panel, no longer only under the mouse.
- A click right after a level opens is no longer lost.
- Demo: what to try now includes dropping a group of monsters and targeting an opponent, and the notes on the map no
  longer catch the clicks around them. The documentation explains how to target.

## [0.4.8] - 2026-12-28

- Demo: it names the other game systems, not only 5E, and says how to go on with your own group.

## [0.4.7] - 2026-12-28

- Mails: the banner is no longer listed as an attachment.

## [0.4.6] - 2026-12-28

- Mails (invitation, sign-up, password) have the look of the app, and all come in English or in French.

## [0.4.5] - 2026-12-28

- The Simple JDR system is now called **D20 Express**. Same rules; campaigns and characters are kept as they are.
- D20 Express: the rage of the Berserker shows on the sheet, on the attack buttons and in the chat. It now starts below
  half of the hit points, no longer below 10.

## [0.4.4] - 2026-12-28

- Chat notifications on the map: the GM's rolls no longer show twice, with one copy that stayed on the screen.
- New build tools (Quasar app-vite 3), with no known flaw left. Nothing changes on the screen. To build from the
  sources: Node 22.22 or later.

## [0.4.3] - 2026-12-28

- Simple JDR: a Berserker below 10 HP deals its damage again. The attack hit, but took nothing off.
- Simple JDR: a character without a talent really spends its energy. It came back full after each technique.
- Players see the Defense of an opponent whose sheet was never opened, unless the GM hides it. In Simple JDR,
  their attack on it says whether it hits.

## [0.4.2] - 2026-12-27

- In a fight, damage and healing are written to the chat in the language of whoever deals them, no longer always in French.

## 0.4.1 - 2026-12-27

- The web server no longer records visits (addresses of the players), and logs are kept small.
- `LEGAL_URL` and `PRIVACY_URL`: the "About" page links to the legal pages of your instance.

## 0.4.0 - 2026-12-27

- [Public demo](https://demo.noctemyr.com): a private table for each visitor, without an account, deleted after three hours.
- The demo mode behind it is off by default: nothing changes for an existing instance.

## 0.3.1 - 2026-12-27

First public version. Earlier numbers were private.

### The table

- Maps in several levels, with walls, doors, windows, roofs and stairs.
- Line of sight, fog of war that remembers what each character explored, animated lights.
- Day and night, weather with sound, drifting clouds.
- Turn order with initiative rolled by the server, encounters ready to place, conditions, boss bars.
- Chat and dice, secret rolls, whispers, pins, notes, session journal, music.
- Pings, live cursors, and a ring around the token of whoever speaks.
- On a phone: the game without the map, for players and GMs.

### Game systems

- A generic system the GM sets up for almost any game.
- 5E (SRD 5.2.1): guided creation, spells, creatures, experience.
- Three homebrew systems: Simple JDR, Vestigia and Les Cendres.

### Worlds and campaigns

- Worlds with their lore and timeline; characters shared between campaigns.
- Invitations, roles, and open registration if the administrator turns it on.

### Privacy at the table

- Hidden pins, hidden names, secret rolls, private notes and the sheets of the GM's characters stay on the
  server. The GM chooses whether players see hit points and the Defense of their target.
- Known limit: a player's browser receives the position of every token of the level.
  [Details](https://noctemyr.com/gm/vision#what-players-cannot-see).

### Hosting

- Docker images for PCs, servers and ARM machines, with nothing to fill in to try it.
- HTTPS with a domain name, optional mail and cache, disk space limit per account.
- App and documentation in English and French.

[0.5.1]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.5.1
[0.5.0]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.5.0
[0.4.9]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.4.9
[0.4.8]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.4.8
[0.4.7]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.4.7
[0.4.6]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.4.6
[0.4.5]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.4.5
[0.4.4]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.4.4
[0.4.3]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.4.3
[0.4.2]: https://github.com/AlexisVedrenne/noctemyr/releases/tag/v0.4.2
