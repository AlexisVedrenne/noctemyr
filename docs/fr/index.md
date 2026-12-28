---
layout: home
hero:
  name: Noctemyr
  text: Votre table de jeu de rôle, chez vous
  tagline: Des cartes qui vivent, des fiches qui calculent, et vos données sur votre machine.
  image: { src: /shots/fr/table-gm.webp, alt: "La table du MJ : une auberge de nuit, éclairée par sa cheminée" }
  actions:
    - { theme: brand, text: Essayer sans compte, link: 'https://demo.noctemyr.com', target: _self }
    - { theme: alt, text: Installer, link: /fr/host/ }
    - { theme: alt, text: Découvrir, link: /fr/play/ }
    - { theme: alt, text: Je suis joueur, link: /fr/play/join }
demoNote: Une table à vous pendant 3 heures, rien à installer.
features:
  - { title: Des cartes vivantes, details: "Murs, portes, lumières animées, brouillard de guerre, météo, jour et nuit. Chaque joueur ne voit que ce que voit son personnage.", link: /fr/gm/maps }
  - { title: Votre jeu, details: "5E (SRD 5.2.1) avec création guidée, des systèmes originaux, et un système générique à régler pour n'importe quel jeu.", link: /fr/systems/ }
  - { title: Sur téléphone aussi, details: "Fiche, dés, combat et chat sans la carte, pour jouer autour d'une vraie table.", link: /fr/play/phone }
  - { title: Chez vous, details: "Une commande Docker, une seule adresse. Vos cartes et vos fiches restent sur votre machine.", link: /fr/host/ }
---

<Film label="Présentation de Noctemyr, sans son : la nuit et l'orage tombent sur une auberge, une porte s'ouvre et révèle la pièce, une fiche lance les dés, un combat commence." />

<TryDemo label="Essayer cette table sans compte" />

## Une carte qui réagit

Les murs arrêtent la vue et la lumière. La nuit tombe, l'orage éclate, et toute la table le voit au même moment.

<div class="shots-pair">
<Shot name="table-player" alt="La vue d'un joueur : seulement ce que voit son personnage" />
<Shot name="sky-storm" alt="La même auberge sous l'orage" />
</div>

[Préparer des cartes](/fr/gm/maps) · [Lumières](/fr/gm/lights) · [Vision et brouillard](/fr/gm/vision) · [Heure et météo](/fr/gm/sky)

## Des fiches et un combat qui calculent

Cliquez sur une valeur, le jet part au chat. L'ordre du tour reste en haut de la carte, et les dégâts et les soins se règlent en quelques clics.

<div class="shots-pair">
<Shot name="sheet" alt="Une fiche de personnage" />
<Shot name="combat" alt="Un combat : l'ordre du tour en haut de la carte" />
</div>

[Choisir un système de jeu](/fr/systems/) · [Mener un combat](/fr/gm/combat)

## Et ensuite ?

Noctemyr avance, et vos retours aident à choisir l'ordre.

<div class="road-grid road-next">
<RoadCard icon="roof" kind="new" title="Créer un toit depuis une pièce">Le toit prend la forme de la pièce fermée par vos murs, au lieu d'être dessiné coin par coin.</RoadCard>
<RoadCard icon="macro" kind="new" title="Macros">Un bouton pour une action répétée : lancer un jet, appliquer un effet.</RoadCard>
<RoadCard icon="dice" kind="new" title="Un nouveau système de jeu">On le choisira avec vous : un jeu que vous avez créé, ou un jeu dont la licence est gratuite et permet de l'intégrer.</RoadCard>
</div>

<p class="road-more"><a href="/fr/roadmap">Voir la roadmap</a></p>

## Libre, et chez vous

Noctemyr est un logiciel libre (AGPL-3.0), sans publicité ni mesure d'audience. Il s'installe sur votre ordinateur ou votre serveur, et vos campagnes y restent.

<TryDemo label="Essayer d'abord, sans compte" note="Une table à vous pendant 3 heures, puis tout est effacé." />

[Installer avec Docker](/fr/host/) · [Sécurité et vie privée](/fr/host/security) · [Préparer sa première partie](/fr/play/first-game)
