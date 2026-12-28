---
layout: home
hero:
  name: Noctemyr
  text: Your role-playing table, at home
  tagline: Maps that live, sheets that do the maths, and your data on your own machine.
  image: { src: /shots/en/table-gm.webp, alt: "The GM's table: an inn at night, lit by its hearth" }
  actions:
    - { theme: brand, text: Try it without an account, link: 'https://demo.noctemyr.com', target: _self }
    - { theme: alt, text: Install, link: /host/ }
    - { theme: alt, text: Discover, link: /play/ }
    - { theme: alt, text: I am a player, link: /play/join }
demoNote: A table of your own for 3 hours, nothing to install.
features:
  - { title: Living maps, details: "Walls, doors, animated lights, fog of war, weather, day and night. Each player only sees what their character sees.", link: /gm/maps }
  - { title: Five game systems, details: "5E (SRD 5.2.1), three original systems, and a generic system to set up for any game.", link: /systems/ }
  - { title: On a phone too, details: "Sheet, dice, combat and chat without the map, to play around a real table.", link: /play/phone }
  - { title: At home, details: "One Docker command, one address. Your maps and sheets stay on your machine.", link: /host/ }
---

<Film label="Noctemyr in a few seconds, silent: night and storm fall on an inn, a door opens and shows the room, a sheet rolls the dice, a fight begins." />

<TryDemo label="Try this table without an account" />

## Five game systems, yours included

The sheet, the dice and the combat follow the system chosen for the campaign.

<SystemCards />

## A map that reacts

Walls stop sight and light. Night falls, a storm breaks, and the whole table sees it at the same moment.

<Compare left="compare-gm" right="compare-player" left-label="GM's view" right-label="Player's view" label="Slide between the GM's view and the player's" caption="The same inn, at the same moment. Drag the bar: the player only sees what their character sees." />

[Prepare maps](/gm/maps) · [Lights](/gm/lights) · [Vision and fog](/gm/vision) · [Time and weather](/gm/sky)

## Sheets and combat that do the maths

Click a value and the roll goes to the chat. The turn order stays at the top of the map, and damage and healing take a few clicks.

<div class="shots-pair">
<Shot name="sheet" alt="A character sheet" />
<Shot name="combat" alt="A fight: the turn order at the top of the map" />
</div>

[Choose a game system](/systems/) · [Run a fight](/gm/combat)

## And after the demo? {#after-the-demo}

The demo is deleted after 3 hours. For a real campaign, you install Noctemyr yourself, and the effort depends on how you play.

<div class="ways">
<div>
<p class="level">The simplest</p>

### At home, or around a table

A PC with Docker and three commands. Your players open the address of that PC, on the same wifi. No domain, no server to rent.

[Install with Docker](/host/)

</div>
<div>
<p class="level">More technical</p>

### Over the internet

A server and a domain name. HTTPS sets itself up, but updates and backups are yours to do.

[Put it online](/host/online)

</div>
<div>
<p class="level">Not yet</p>

### With nothing to look after

A desktop app, without Docker or a server, is planned. A hosted version is under study.

[See the roadmap](/roadmap)

</div>
</div>

### And your players?

**They install nothing.** A browser is enough, on a computer or a phone.

1. You send them a sign-up link.
2. They choose a username and a password.
3. You add them to your campaign: it is waiting on their home page.

## What comes next?

Noctemyr keeps moving, and your feedback helps set the order.

<div class="road-grid road-next">
<RoadCard icon="roof" kind="new" title="Create a roof from a room">The roof takes the shape of the room closed by your walls, instead of being drawn corner by corner.</RoadCard>
<RoadCard icon="macro" kind="new" title="Macros">One button for an action you repeat: make a roll, apply an effect.</RoadCard>
<RoadCard icon="dice" kind="new" title="A new game system">We will choose it with you: a game you created, or one whose licence is free and allows us to include it.</RoadCard>
</div>

<p class="road-more"><a href="/roadmap">See the roadmap</a></p>

## Free, and at home

Noctemyr is free software (AGPL-3.0), with no advertising and no audience measurement. It installs on your computer or your server, and your campaigns stay there. If development ever stopped, your table would keep working.

The project is young, and it already runs real games. A question, a doubt, an idea? [Come and talk about it](https://github.com/AlexisVedrenne/noctemyr/discussions).

<TryDemo label="Try it first, without an account" note="A table of your own for 3 hours, then everything is deleted." />

[Install with Docker](/host/) · [Security and privacy](/host/security) · [Prepare your first game](/play/first-game)
