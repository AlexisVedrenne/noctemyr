# Architecture Modulaire — Systèmes de Jeu Noctemyr

> **Guide d'implémentation et d'extension — document de référence**  
> Dernière mise à jour : juin 2026  
> Portée : backend .NET 10 + frontend Vue 3 / TypeScript

---

## Table des matières

1. [Audit de l'architecture actuelle](#1-audit-de-larchitecture-actuelle)
2. [Architecture modulaire cible](#2-architecture-modulaire-cible)
3. [Structure technique détaillée](#3-structure-technique-détaillée)
4. [Pipeline d'ajout d'un nouveau système](#4-pipeline-dajout-dun-nouveau-système)
5. [Standardisation des interfaces](#5-standardisation-des-interfaces)
6. [Gestion des composants génériques](#6-gestion-des-composants-génériques)
7. [Bonnes pratiques d'extensibilité](#7-bonnes-pratiques-dextensibilité)
8. [Exemple complet — système "Chroniques Obscures"](#8-exemple-complet--système-chroniques-obscures)
9. [Vision long terme](#9-vision-long-terme)

---

## 1. Audit de l'architecture actuelle

### 1.1 Vue d'ensemble

~~L'architecture actuelle est **hybride** : le backend applique un pattern Strategy propre et extensible, mais le frontend est couplé à Simple JDR par des conditions hardcodées. L'ajout d'un deuxième système requiert des modifications dans au moins 5 fichiers frontend sans aucun contrat formel pour les guider.~~

**✅ Migration complète (juin 2026).** Backend et frontend sont désormais entièrement modulaires. L'ajout d'un nouveau système ne nécessite aucune modification du code core — uniquement les fichiers du module lui-même + 1 ligne dans `game-systems/index.ts`.

### 1.2 Cartographie des couplages

| Couche | Composant | État | Problème |
|--------|-----------|------|----------|
| Backend | `IGameSystem.cs` | ✅ Générique | Interface propre |
| Backend | `GameSystemRegistry.cs` | ✅ Générique | DI + lookup + `Has()` |
| Backend | `GameSystemController.cs` | ✅ Générique | Lit DB, expose `hasImplementation` |
| Backend | `GameSystemDefinition` entity | ✅ Place sur l'instance | Proposé / obsolète / ordre (doc, logo, résumé : code front) |
| Backend | `CharacterService.UpdateSheet()` | ✅ Générique | Délègue au registry |
| Backend | `SimpleJdrGameSystem.cs` | ✅ Isolé | Logique propre au système |
| Frontend | `game-systems/index.ts` | ✅ Générique | `GAME_SYSTEM_KEYS` supprimé |
| Frontend | `stores/gameSystem.ts` | ✅ Générique | Fetch + cache liste depuis API |
| Frontend | `CharacterSheetDialog.vue` | ✅ Générique | `<component :is="sheetComponent">` via registry |
| Frontend | `GameCombatPanel.vue` | ✅ Générique | `adapter.getInitiativeBonus()` + `adapter.getHp()` |
| Frontend | `CampaignSettingsDialog.vue` | ✅ Générique | Utilise `gameSystemStore.getLabel()` |
| Frontend | `CampaignForm.vue` | ✅ Générique | Options depuis `gameSystemStore.visibleSystems` |
| Frontend | `vfxTypes.ts` | ✅ Générique | `VFXEffectType = string` (ouvert) |
| Frontend | `SimpleJdrCharacterSheet.vue` | ✅ Isolé | 880 lignes, 100% spécifique |
| Frontend | `sheetSummary.ts`, `combatTypes.ts`, `vfxBus.ts` | ✅ Générique | Infrastructure propre |
| Frontend | `game-systems/core/GameSystemRegistry.ts` | ✅ Nouveau | Registre singleton frontend |
| Frontend | `game-systems/core/IGameSystemAdapter.ts` | ✅ Nouveau | Contrat adapter (`getInitiativeBonus`, `getHp`, `getDefense`, `getSummary`) |
| Frontend | `game-systems/core/ISheetComponentProps.ts` | ✅ Nouveau | Props/emits standard tout composant fiche |
| Frontend | `game-systems/simple-jdr/adapter.ts` | ✅ Nouveau | `SimpleJdrAdapter` implements `IGameSystemAdapter` |
| Frontend | `game-systems/simple-jdr/index.ts` | ✅ Nouveau | Registration dans le registre (lazy component) |

### 1.3 Points corrigés (juin 2026)

#### `CharacterSheetDialog.vue` — ✅ corrigé

```vue
<!-- Avant — fragile, ne scale pas -->
<SimpleJdrCharacterSheet v-if="gameSystemKey === 'simple-jdr'" ... />

<!-- Après — composant dynamique via registry -->
<component :is="sheetComponent" v-if="sheetComponent" ... />
```

`sheetComponent` = `gameSystemRegistry.get(props.gameSystemKey)?.sheetComponent`. Zéro import système dans le core.

#### `GameCombatPanel.vue` — ✅ corrigé

```typescript
// Avant — logique Simple JDR dans composant core
function rollInitiativeForToken(token) {
  if (key === 'simple-jdr' && token.character?.sheetData) {
    const sheet = parseSheet(token.character.sheetData)
    return rollD20() + sheet.agilite + (sheet.talent === 'agile' ? 2 : 0)
  }
  return rollD20()
}

// Après — délégation via adapter
function rollInitiativeForToken(token: TokenDto): number {
  const adapter = gameSystemRegistry.get(campaignStore.currentCampaign?.gameSystemKey ?? '')?.adapter
  const bonus = adapter?.getInitiativeBonus(token.character?.sheetData ?? '') ?? 0
  return rollD20() + bonus
}
```

#### `vfxTypes.ts` — ✅ corrigé

```typescript
// Avant — union fermée polluée par les sorts Simple JDR
type VFXEffectType = 'hit' | 'crit' | 'projectile' | 'frost' | ...

// Après — type ouvert
type VFXEffectType = string  // Convention: effets core non préfixés, effets système "key:effect"
```

### 1.4 Risques de dette technique restants

~~Tous les risques listés ci-dessous ont été résolus par la migration juin 2026.~~

| Risque | Probabilité | Impact | Source | Statut |
|--------|-------------|--------|--------|--------|
| Oubli de branche `v-else-if` pour un nouveau système | ~~Élevée~~ | ~~Critique~~ | `CharacterSheetDialog.vue` | ✅ Résolu |
| Logique combat incomplète pour un nouveau système | ~~Élevée~~ | ~~Fort~~ | `GameCombatPanel.vue` | ✅ Résolu |
| `vfxTypes.ts` qui grossit de façon incontrôlée | ~~Moyenne~~ | ~~Moyen~~ | Couplage VFX/système | ✅ Résolu |

### 1.5 Ce qui est déjà propre

- **Backend** : pattern Strategy propre. Ajouter `MySystemGameSystem.cs` + 1 ligne `Program.cs` = backend opérationnel.
- **`GameSystemDefinition` (DB)** : proposé / obsolète / ordre sur l'instance ; tout le reste est livré avec le code (§1.6).
- **`GameSystemRegistry.Has(key)`** : le controller expose `hasImplementation` pour signaler si un système DB a un module code correspondant.
- **`stores/gameSystem.ts`** : liste chargée depuis l'API, `getLabel(key)` disponible partout. Plus de maps hardcodées dans `CampaignSettingsDialog` ni `CampaignForm`.
- **Patch JSON** : `ComputeSheet(currentData, patchJson)` est un contrat générique.
- **`sheetSummary.ts`**, **`vfxBus.ts`**, **`combatTypes.ts`** : infrastructure agnostique.
- **`Character.SheetData` (JSONB)** : zéro migration à chaque changement de structure de fiche.

---

## 1.6 Ce qu'un système apporte, ce que la base garde (revu le 18 déc. 2026)

**Tout ce qu'on montre d'un système est livré avec son code**, dans son dossier front `game-systems/<key>/` :

| Fichier | Rôle |
|---------|------|
| `index.ts` | `gameSystemRegistry.register({ key, label, sheetComponent, adapter, theme?, logo, summary, genres, loadRules })` |
| `logo.svg` | emblème carré (style « Le Seuil » : trait or `#FDC800` sur nuit `#04080F`, disque et cercle `#B38D00`) |
| `rules.fr.md` / `rules.en.md` | documentation complète pour les joueurs (Markdown, tableaux GFM), chargée à la demande (`import('./rules.xx.md?raw')`, un fichier par langue) |
| `summary` / `genres` | une ou deux phrases et quelques genres, en FR et EN (`Localized`) |

Lecture côté écrans : **`useSystemMeta()`** (`game-systems/core/useSystemMeta.ts`) → `logo(key)`, `summary(key)`, `genres(key)`, `loadRules(key)` dans la langue de l'appli. Fenêtre commune : `components/campaign/GameSystemInfoDialog.vue` (logo, résumé, genres, règles). Règles chargées par **`useSystemRules(key, active)`** et affichées par le lecteur commun **`components/docs/DocReader.vue`** (Markdown assaini par `markdownToHtml`, sommaire h2 / h3, recherche dans la page). Choix du système à la création d'une campagne : `GameSystemPickerDialog.vue` (liste + recherche + genres, aperçu avec la doc) ; la recherche et les puces de genre lisent `summary` / `genres` : les remplir dans les deux langues. En partie, onglet « Règles » (rail + compagnon) : `components/game/rules/GameRulesPanel.vue`, mêmes règles. Un `rules.xx.md` doit donc se lire dans un panneau de 372 px : titres `##` / `###` courts (ils forment le sommaire), tableaux de 3 colonnes au plus si possible (au-delà, ils défilent sur le côté).

**La base ne garde que la place du système sur l'instance** : `GameSystemDefinition { Id, Key, IsVisible, IsDeprecated, SortOrder, CreatedAt, UpdatedAt }` (migration 62 `SlimGameSystemDefinition` : `Label`, `Description`, `RulesContent`, `IconUrl`, `ConfigJson` supprimés). Le nom du DTO vient de `IGameSystem.Label` (la clé si le système n'a pas de code).

| Règle | Détail |
|-------|--------|
| **Création** | Automatique au démarrage : `GameSystemDefinitionService.EnsureDefinitionsAsync()` crée une ligne (proposée, après les autres) pour chaque `IGameSystem` enregistré qui n'en a pas. **Ajouter un système ne demande plus de migration.** Les 3 premiers gardent leur `HasData`. |
| **Modification (SuperAdmin)** | `PUT /api/gamesystems/{id}` `{ isVisible, isDeprecated }` ; `PUT /api/gamesystems/order` `{ ids }` (liste complète). Proposer un système sans code = 400. |
| **`Key`** | Identifiant stable, jamais modifié, = `IGameSystem.Key` = clé front. |
| **`HasImplementation`** | Calculé : `GameSystemRegistry.Has(key)`. |

| Méthode | Route | Auth | Usage |
|---------|-------|------|-------|
| `GET` | `/api/gamesystems` | Authentifié | Tous, avec leurs indicateurs (une campagne retrouve un système masqué) |
| `GET` | `/api/gamesystems/admin` | SuperAdmin | Idem, pour l'admin |
| `PUT` | `/api/gamesystems/{id}` | SuperAdmin | Proposé / obsolète |
| `PUT` | `/api/gamesystems/order` | SuperAdmin | Ordre |

**Réglages de campagne d'un système (22 déc. 2026, système générique)** : `Campaign.GameSystemConfig` (jsonb). Un système qui en a besoin implémente `DefaultConfig()` (posé à la création), `NormalizeConfig(json)` (valide et nettoie, `AppException` 400), et s'il le faut `InitiativeDieFor(config)` / `GetInitiativeBonus(sheet, config)` (appelés par le combat ; par défaut = les méthodes sans réglages). Route `PUT /api/campaign/{id}/system-config` (MJ) → `GameSystemConfigChanged(campaignId, config)` au groupe campagne ; le front lit `campaignStore.currentCampaign.gameSystemConfig` (adapter et fiche). Les autres systèmes n'ont pas de réglages (400). Des valeurs de fiche tirées des réglages (maximum des PV = base + stat × facteur) : `ComputeSheet(sheet, patch, config)` (appelé par `ApplySheetPatchAsync` avec les réglages de la campagne de l'action) et `GetHp(sheet, config)` (combat) ; par défaut, les méthodes sans réglages. Une fiche qui affiche des réglages peut recevoir des réglages à la place de ceux de la campagne (prop `config` de `GenericCharacterSheet`) : c'est l'aperçu en direct de l'éditeur, qui n'enregistre rien.

Admin (onglet « Systèmes de jeu ») : logo, nom, clé, résumé, interrupteurs Proposé / Obsolète, monter / descendre, bouton **« Documentation »** (lecture seule). Plus d'éditeur de règles ni d'adresse d'icône.

## 2. Architecture modulaire cible

### 2.1 Principe fondamental

> Chaque système de jeu est un **module autonome**. Le core ne connaît aucun système. Les systèmes se branchent sur le core via des contrats (interfaces + registres). Zéro `if (key === '...')` dans le code core.

### 2.2 Séparation core / modules

```
CORE                          MODULE (ex: simple-jdr)
─────────────────────         ───────────────────────────────
CharacterSheetDialog    ←──── ISheetComponent (interface Vue)
GameCombatPanel         ←──── IGameSystemAdapter (interface TS)
vfxBus + vfxTypes       ←──── VFXEffectType extensible (union ouverte)
IGameSystem (backend)   ←──── SimpleJdrGameSystem : IGameSystem
GameSystemRegistry      ←──── Registration via DI
```

Le core expose des **slots d'extension**. Les modules les remplissent. Le core ne fait jamais référence à un module par son nom.

### 2.3 Pattern : Registre frontend

Aujourd'hui le registre existe côté backend (`GameSystemRegistry.cs`). Il faut son équivalent côté frontend.

```typescript
// core/gameSystemRegistry.ts
interface GameSystemFrontend {
  key: string
  label: string
  sheetComponent: Component          // composant Vue de la fiche
  adapter: IGameSystemAdapter        // logique combat, initiative, HP
  vfxEffects?: string[]             // noms d'effets déclarés par ce système
}

class GameSystemFrontendRegistry {
  private map = new Map<string, GameSystemFrontend>()

  register(def: GameSystemFrontend) {
    this.map.set(def.key, def)
  }

  get(key: string): GameSystemFrontend | undefined {
    return this.map.get(key)
  }

  getLabel(key: string): string {
    return this.map.get(key)?.label ?? key
  }
}

export const gameSystemRegistry = new GameSystemFrontendRegistry()
```

### 2.4 Pattern : Adapter système

Le `IGameSystemAdapter` remplace toutes les branches `if (key === '...')` dans le code core.

```typescript
// core/IGameSystemAdapter.ts
export interface IGameSystemAdapter {
  /** Calcule le bonus d'initiative à partir des données de fiche brutes */
  getInitiativeBonus(sheetData: string): number

  /** Extrait HP courant / max depuis sheetData */
  getHp(sheetData: string): { current: number; max: number }

  /** Extrait Défense depuis sheetData */
  getDefense(sheetData: string): number

  /** Construit le SheetSummary affiché dans les panels */
  getSummary(sheetData: string): SheetSummary

  /** Retourne la liste des VFXEffectType déclarés par ce système */
  getVfxEffects(): string[]
}
```

### 2.5 Pattern : Composant de fiche

```typescript
// core/ISheetComponent.ts
// Props standard que tout composant de fiche doit accepter
export interface SheetComponentProps {
  characterId: number
  sheetData: string
  canEdit: boolean
  campaignId: number
  authorId: number
  compact: boolean
  inCombat: boolean
  target: CombatTarget | null
}

// Emits standard
export interface SheetComponentEmits {
  updated: [patchJson: string]        // patch JSON à envoyer au backend
  summary: [summary: SheetSummary]    // résumé pour les panels
}
```

Tout composant de fiche implémente ces props/emits. Le core n'a pas besoin d'en savoir plus.

> **Règle : jets de dés depuis la fiche — MJ toujours en jet secret**
>
> Tous les jets déclenchés depuis un composant fiche doivent utiliser `/sr` si l'utilisateur est MJ. Ne pas passer `isMJ` en prop — lire `CampaignStore` directement dans le composant fiche :
>
> ```typescript
> const campaignStore = CampaignStore()
> const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')
>
> async function sendRoll(formula: string, label: string) {
>   const prefix = isMJ.value ? '/sr' : '/r'
>   await chatStore.sendMessage(`${prefix} ${formula} [${label}]`, props.campaignId, props.authorId)
> }
> ```
>
> Cette règle s'applique à **tous** les modules système (`simple-jdr`, `vestigia`, et tout futur système), pour tout type de jet (stat, attaque, dégâts…).

> **Règle : apparence de la fiche — variables `--sh-*` (déc. 2026)**
>
> La fiche s'affiche dans `SheetBody` (partie : fenêtre, panneau de combat, page mobile ; page Personnages), qui pose sur son conteneur `.sheet-skin` les variables du thème (`core/sheetTheme.ts`) : `--sh-accent`, `--sh-accent-ink`, `--sh-surface`, `--sh-surface-raised`, `--sh-line`, `--sh-ink`, `--sh-ink-muted`, `--sh-ink-faint`, `--sh-title-font`, `--sh-font` (et `--q-primary` = l'accent). **Le décor d'une fiche (cartes, lignes, textes, titres de section, onglets internes, accent) passe par ces variables** ; les couleurs qui ont un sens (PV rouges, mana violet, eau bleue, radiation…) restent propres au système. Titres de section en `--sh-title-font`, nombres en `--sh-font` (les chiffres gothiques se lisent mal). Textes d'au moins 11 px.
>
> Par défaut : nuit et or « Le Seuil ». Un système peut donner son propre thème à l'enregistrement, seules les clés données changent :
>
> ```typescript
> gameSystemRegistry.register({
>   key: 'mon-systeme', label: 'Mon système', sheetComponent, adapter,
>   theme: { accent: '#E0743A', titleFont: "'Mon Titre', serif" },
> })
> ```

### 2.5 bis Textes d'un système (FR / EN, lot 5 bis, 22 déc. 2026)

Un système livre ses textes dans son dossier : **`game-systems/<clé>/i18n.ts`** = `export default { fr: {…}, en: {…} }` (même syntaxe que `src/i18n` : `{nom}`, pluriels `un | plusieurs`, pas d'autre `|` ni de `@`). L'enregistrement passe `messages` ; le registre les remet à vue-i18n sous **`systems.<clé>.*`** (`setMessagesSink`, branché par `boot/i18n.ts`, rejoue les systèmes déjà enregistrés). Modèle Foundry : un fichier de langue par système.

- **Lecture** : `const { st } = useSystemI18n('<clé>')` puis `st('weapons.epee')`, `st('pointsLeft', { n })`, `st('count', { n }, n)` (pluriel). Hors gabarit, un `computed` pour les listes d'options (elles suivent la langue).
- **Données** : la fiche enregistre des **clés** (`epee`, `soin`…), jamais un libellé ; les tables de `types.ts` ne gardent que les valeurs de jeu (dés, coûts, icônes, couleurs). Un nom saisi par le joueur (arme des Cendres / de Vestigia) reste du texte libre ; un préréglage s'écrit dans la langue de qui l'ajoute.
- **Chat** : un jet porte son libellé dans la langue de celui qui lance (aucune clé stockée ; les suffixes lus par `utils/chatRoll.ts`, `·R:n` / `·S:n`, restent hors traduction).
- **Termes anglais** : ceux du `rules.en.md` du système (la fiche et la doc disent la même chose).
- **Réglages de départ** (système avec réglages, générique) : `IGameSystem.DefaultConfig(english)` nomme dans la langue du MJ (`MessageTranslator.WantsEnglish` à la création) ; mêmes ids dans les deux langues.

### 2.5 ter Règle de dégâts propre à un système (22 déc. 2026)

`IGameSystem.HpChangePatch(sheet, amount, heal)` : le panneau de combat (dégâts / soins) demande d'abord au système son patch de fiche ; `null` (défaut) = PV courants fixés par `GetHpPatch`. Le 5E s'en sert pour les PV temporaires et les jets contre la mort ; sa fiche applique la même règle côté front.

### 2.6 VFX : union ouverte

Plutôt qu'une union fermée dans `vfxTypes.ts`, on utilise `string` avec une convention de nommage :

```typescript
// Actuel (fermé, couplé)
type VFXEffectType = 'hit' | 'crit' | 'projectile' | 'frost' // ...

// Cible (ouvert, modulaire)
type VFXEffectType = string  // Convention: "system-key:effect-name" ou effets core

// Effets core (non préfixés, toujours disponibles) :
// 'hit', 'crit', 'miss', 'death', 'heal', 'shield'
// Effets système (préfixés) :
// 'simple-jdr:frost', 'simple-jdr:lightning', 'my-system:fireball', etc.

// Le VFX layer filtre/ignore les effets qu'il ne connaît pas
```

---

## 3. Structure technique détaillée

### 3.1 Arborescence cible

```
frontend/src/
├── stores/
│   └── gameSystem.ts                  ← ✅ Store Pinia : fetch liste depuis API, getLabel()
│
├── interfaces/api/
│   └── gameSystemDto.ts               ← ✅ GameSystemDto (shape complet DB) + UpdateGameSystemDto
│
├── game-systems/
│   ├── core/                          ← Contrats et infrastructure partagée
│   │   ├── GameSystemRegistry.ts      ← Registre frontend (composants + adapters)
│   │   ├── IGameSystemAdapter.ts      ← Interface adapter
│   │   ├── ISheetComponentProps.ts    ← Props/emits standard fiche
│   │   ├── sheetSummary.ts            ← (déjà là) Interface SheetSummary
│   │   ├── combatTypes.ts             ← (déjà là) CombatTarget
│   │   ├── vfxBus.ts                  ← (déjà là) Event bus
│   │   └── vfxTypes.ts                ← Effets core + type string ouvert
│   │
│   ├── simple-jdr/                    ← Module Simple JDR
│   │   ├── index.ts                   ← Point d'entrée + registration
│   │   ├── types.ts                   ← SimpleJdrSheet + types spécifiques
│   │   ├── adapter.ts                 ← SimpleJdrAdapter : IGameSystemAdapter
│   │   ├── diceFormulas.ts            ← Formules de dés
│   │   ├── vfx.ts                     ← Mappings VFX Simple JDR
│   │   ├── SimpleJdrCharacterSheet.vue ← Composant fiche (court)
│   │   ├── sheet/                     ← Parties de la fiche, contexte partagé, style commun
│   │   └── assets/                    ← Icônes, images spécifiques
│   │
│   ├── my-system/                         ← Votre système (exemple)
│   │   ├── index.ts
│   │   ├── types.ts
│   │   ├── adapter.ts
│   │   ├── diceFormulas.ts
│   │   ├── MySystemCharacterSheet.vue
│   │   └── assets/
│   │
│   └── index.ts                       ← Import + registration de tous les modules
│
└── ...

backend/Noctaris/
├── Entities/
│   └── GameSystemDefinition.cs        ← ✅ Entité DB (métadonnées + config admin)
│
├── DTOs/GameSystem/
│   ├── GameSystemDefinitionDto.cs     ← ✅ DTO lecture (+ hasImplementation calculé)
│   └── UpdateGameSystemDefinitionDto.cs ← ✅ DTO update admin
│
├── GameSystems/
│   ├── IGameSystem.cs                 ← Interface backend (inchangée)
│   ├── GameSystemRegistry.cs          ← Registry backend + Has(key)
│   ├── SimpleJdrGameSystem.cs         ← Logique Simple JDR
│   └── MySystem/
│       └── MySystemGameSystem.cs         ← Votre système
│
└── Controllers/
    └── GameSystemController.cs        ← ✅ Lit DB + admin PUT/GET
```

### 3.2 Conventions de nommage

| Artefact | Convention | Exemple |
|----------|-----------|---------|
| Clé système | `kebab-case` | `simple-jdr`, `my-system`, `call-of-cthulhu` |
| Dossier frontend | `kebab-case` | `game-systems/my-system/` |
| Classe backend | `PascalCaseGameSystem` | `MySystemGameSystem` |
| Composant Vue | `PascalCaseCharacterSheet.vue` | `MySystemCharacterSheet.vue` |
| Adapter TS | `PascalCaseAdapter` | `MySystemAdapter` |
| Types TS | `PascalCaseSheet` | `MySystemSheet` |
| Effets VFX | `system-key:effect-name` | `my-system:fireball` |
| Migration EF | `Add[System]GameSystem` | `AddMySystemGameSystem` (si entités DB) |

### 3.3 Responsabilités par couche

```
┌─────────────────────────────────────────────────────────────────┐
│  BACKEND                                                        │
│  IGameSystem : validation, calcul des dérivés, défense         │
│  Aucune logique UI. Aucune connaissance du frontend.           │
├─────────────────────────────────────────────────────────────────┤
│  FRONTEND CORE                                                  │
│  GameSystemRegistry : lookup composant + adapter par key       │
│  CharacterSheetDialog : monte le composant via registry        │
│  GameCombatPanel : délègue à adapter.getInitiativeBonus()     │
│  Aucun import direct d'un module système.                      │
├─────────────────────────────────────────────────────────────────┤
│  FRONTEND MODULE (ex: simple-jdr/)                             │
│  types.ts : structure de données de la fiche                   │
│  adapter.ts : extraction HP, défense, initiative depuis JSON   │
│  SimpleJdrCharacterSheet.vue : UI complète de la fiche        │
│  diceFormulas.ts : formules dés                                │
│  vfx.ts : mappings effets visuels                              │
│  index.ts : registration dans gameSystemRegistry              │
└─────────────────────────────────────────────────────────────────┘
```

---

## 4. Pipeline d'ajout d'un nouveau système

> Cette section est une checklist exhaustive. Chaque étape est indépendante et vérifiable.

### Phase 1 — Backend (obligatoire)

#### Étape 1.1 — Créer la classe GameSystem

Créer `backend/Noctaris/GameSystems/[SystemName]/[SystemName]GameSystem.cs` :

```csharp
using System.Text.Json;
using System.Text.Json.Nodes;
using Noctaris.Exceptions;

namespace Noctaris.GameSystems.[SystemName];

public class [SystemName]GameSystem : IGameSystem
{
    public string Key => "[system-key]";
    public string Label => "[Nom lisible]";
    public string? Description => "[Description courte]";

    public string ComputeSheet(string? currentSheetData, string patchJson)
    {
        // 1. Désérialiser la fiche courante (ou créer par défaut)
        var sheet = currentSheetData is null
            ? new [SystemName]Sheet()
            : JsonSerializer.Deserialize<[SystemName]Sheet>(currentSheetData, _jsonOptions)
              ?? new [SystemName]Sheet();

        // 2. Appliquer le patch
        ApplyPatch(sheet, patchJson);

        // 3. Valider les invariants
        Validate(sheet);

        // 4. Recalculer les dérivés
        sheet.DerivedStat = ComputeDerived(sheet);

        // 5. Retourner le JSON sérialisé
        return JsonSerializer.Serialize(sheet, _jsonOptions);
    }

    public int GetDefense(string sheetData)
    {
        var sheet = JsonSerializer.Deserialize<[SystemName]Sheet>(sheetData, _jsonOptions);
        return sheet?.Defense ?? 10;
    }

    private void ApplyPatch(object sheet, string patchJson) { /* ... */ }
    private void Validate(object sheet) { /* throws AppException(400) si invalide */ }

    private static readonly JsonSerializerOptions _jsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };
}
```

#### Étape 1.2 — Enregistrer dans Program.cs

```csharp
// Ajouter après la ligne SimpleJdrGameSystem
builder.Services.AddSingleton<IGameSystem, [SystemName]GameSystem>();
```

C'est **tout** pour le backend. Le `GameSystemRegistry` se construit automatiquement depuis tous les `IGameSystem` enregistrés.

#### Étape 1.3 — Vérification backend

```bash
cd backend/Noctaris
dotnet build
# Appeler GET /api/gamesystems → le nouveau système doit apparaître
```

---

### Phase 2 — Frontend types et adapter

#### Étape 2.1 — Créer le dossier module

```
frontend/src/game-systems/[system-key]/
├── index.ts
├── types.ts
├── adapter.ts
├── diceFormulas.ts
├── [SystemName]CharacterSheet.vue
└── vfx.ts (optionnel)
```

#### Étape 2.2 — Définir les types (`types.ts`)

```typescript
// Définir la structure complète de la fiche
export interface [SystemName]Sheet {
  // Statistiques de base
  stat1: number
  stat2: number
  // Ressources
  hpCurrent: number
  hpMax: number
  // Équipement, compétences, etc.
  // ...
}

// Valeur par défaut
export function defaultSheet(): [SystemName]Sheet {
  return {
    stat1: 0,
    stat2: 0,
    hpCurrent: 10,
    hpMax: 10,
    // ...
  }
}

// Parser sécurisé depuis JSON
export function parseSheet(sheetData: string | null | undefined): [SystemName]Sheet {
  if (!sheetData) return defaultSheet()
  try {
    return { ...defaultSheet(), ...JSON.parse(sheetData) }
  } catch {
    return defaultSheet()
  }
}
```

#### Étape 2.3 — Implémenter l'adapter (`adapter.ts`)

```typescript
import type { IGameSystemAdapter } from '../core/IGameSystemAdapter'
import type { SheetSummary } from '../core/sheetSummary'
import { parseSheet } from './types'

export class [SystemName]Adapter implements IGameSystemAdapter {
  getInitiativeBonus(sheetData: string): number {
    const sheet = parseSheet(sheetData)
    return sheet.stat1  // Remplacer par la formule du système
  }

  getHp(sheetData: string): { current: number; max: number } {
    const sheet = parseSheet(sheetData)
    return { current: sheet.hpCurrent, max: sheet.hpMax }
  }

  getDefense(sheetData: string): number {
    const sheet = parseSheet(sheetData)
    return sheet.defense ?? 10
  }

  getSummary(sheetData: string): SheetSummary {
    const sheet = parseSheet(sheetData)
    return {
      resources: [
        { key: 'hp', current: sheet.hpCurrent, max: sheet.hpMax, color: 'hp' },
        // Ajouter d'autres ressources si nécessaire
      ]
    }
  }

  getVfxEffects(): string[] {
    // Retourner les noms d'effets VFX propres à ce système
    return ['[system-key]:effect1', '[system-key]:effect2']
  }
}

export const [systemName]Adapter = new [SystemName]Adapter()
```

#### Étape 2.4 — Créer le composant de fiche (`[SystemName]CharacterSheet.vue`)

```vue
<script setup lang="ts">
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import { parseSheet, [SystemName]Sheet } from './types'

// Respecter exactement le contrat d'interface
const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const sheet = computed(() => parseSheet(props.sheetData))

function patch(fields: Partial<[SystemName]Sheet>) {
  emit('updated', JSON.stringify(fields))
}
</script>

<template>
  <!-- UI spécifique au système. Aucune restriction sur ce que ce composant fait. -->
</template>
```

#### Étape 2.5 — Enregistrer le module (`index.ts`)

```typescript
import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { [systemName]Adapter } from './adapter'

gameSystemRegistry.register({
  key: '[system-key]',
  label: '[Nom lisible]',
  // Chargement lazy — la fiche n'est chargée que si la campagne utilise ce système
  sheetComponent: defineAsyncComponent(
    () => import('./[SystemName]CharacterSheet.vue')
  ),
  adapter: [systemName]Adapter,
  // Textes FR / EN de la fiche (./i18n.ts), lus par useSystemI18n('[system-key]') — § 2.5 bis
  messages,
})
```

#### Étape 2.6 — Brancher dans `game-systems/index.ts`

```typescript
// Ajouter l'import en bas des registrations existantes
import './[system-key]'
```

C'est tout. L'import exécute le `register()` de l'étape 2.5. Le core n'est pas modifié.

---

### Phase 3 — Composants core (modification unique, pas par système)

> **Ces modifications sont à faire une seule fois lors de la migration vers l'architecture cible. Elles ne se répètent pas pour chaque nouveau système.**

#### Étape 3.1 — Refactoriser `CharacterSheetDialog.vue`

Remplacer le `v-if="key === 'simple-jdr'"` par un composant dynamique :

```vue
<script setup lang="ts">
import { gameSystemRegistry } from '@/game-systems/core/GameSystemRegistry'

const systemDef = computed(() =>
  props.gameSystemKey ? gameSystemRegistry.get(props.gameSystemKey) : undefined
)
const sheetComponent = computed(() => systemDef.value?.sheetComponent)
</script>

<template>
  <q-tab-panel v-if="sheetComponent" name="sheet">
    <component
      :is="sheetComponent"
      :character-id="characterId"
      :sheet-data="localSheetData"
      :can-edit="canEdit"
      :campaign-id="campaignId"
      :author-id="authorId"
      :compact="compact"
      :in-combat="inCombat"
      :target="target"
      @updated="localSheetData = $event"
      @summary="summary = $event"
    />
  </q-tab-panel>
</template>
```

#### Étape 3.2 — Refactoriser `GameCombatPanel.vue`

Remplacer les branches `if (key === 'simple-jdr')` par des appels d'adapter :

```typescript
// Avant
function rollInitiativeForToken(token: TokenDto): number {
  if (key === 'simple-jdr' && token.character?.sheetData) {
    const sheet = parseSheet(token.character.sheetData)
    return rollD20() + sheet.agilite + (sheet.talent === 'agile' ? 2 : 0)
  }
  return rollD20()
}

// Après
function rollInitiativeForToken(token: TokenDto): number {
  const adapter = gameSystemRegistry.get(key)?.adapter
  const bonus = adapter?.getInitiativeBonus(token.character?.sheetData ?? '') ?? 0
  return rollD20() + bonus
}
```

#### Étape 3.3 — Refactoriser `CampaignSettingsDialog.vue`

```typescript
// Avant — map hardcodée
const rulesetLabels: Record<string, string> = { 'simple-jdr': 'Simple JDR', ... }
const currentSystemLabel = computed(() => rulesetLabels[key] ?? key)

// Après — via registry
const currentSystemLabel = computed(() =>
  gameSystemRegistry.getLabel(
    campaignStore.currentCampaign?.gameSystemKey ?? ''
  )
)
```

---

### Checklist récapitulative

#### Pour chaque nouveau système :

- [ ] **Backend** : créer `[SystemName]GameSystem.cs` implémentant `IGameSystem`
- [ ] **Backend** : enregistrer dans `Program.cs`
- [ ] ~~Ligne `HasData` + migration~~ : plus nécessaire, la ligne `GameSystemDefinition` est créée au démarrage (§1.6)
- [ ] **Frontend** : créer `game-systems/[key]/types.ts`
- [ ] **Frontend** : créer `game-systems/[key]/adapter.ts`
- [ ] **Frontend** : créer `game-systems/[key]/[SystemName]CharacterSheet.vue` — tous les jets de dés utilisent `/sr` si `isMJ.value` (via `CampaignStore().myRole`)
- [ ] **Frontend** : créer `game-systems/[key]/index.ts` avec `gameSystemRegistry.register(...)` (logo, résumé FR / EN, genres, `loadRules`)
- [ ] **Frontend** : `logo.svg`, `rules.fr.md`, `rules.en.md` dans le dossier (règles écrites pour les joueurs, fidèles à ce que fait la fiche)
- [ ] **Frontend** : ajouter `import './[key]'` dans `game-systems/index.ts`
- [ ] **Vérification** : `GET /api/gamesystems` retourne le nouveau système avec `hasImplementation: true`
- [ ] **Vérification** : select création campagne affiche le nouveau système
- [ ] **Vérification** : création de campagne avec ce système, fiche visible + éditable
- [ ] **Vérification** : panel combat : initiative + HP corrects

#### Une seule fois (migration architecture) :

- [x] **DB** : entité `GameSystemDefinition` + seeder `simple-jdr` + migration `AddGameSystemDefinition`
- [x] **Backend** : `GameSystemRegistry.Has(key)` + controller lit DB + endpoints admin
- [x] **Frontend** : `stores/gameSystem.ts` + `GameSystemDto` mis à jour
- [x] **Frontend** : `CampaignSettingsDialog` → `gameSystemStore.getLabel()`
- [x] **Frontend** : `CampaignForm` → `gameSystemStore.visibleSystems` (plus de map hardcodée)
- [x] **Frontend** : `game-systems/index.ts` nettoyé (`GAME_SYSTEM_KEYS` supprimé)
- [x] Créer `game-systems/core/GameSystemRegistry.ts`
- [x] Créer `game-systems/core/IGameSystemAdapter.ts`
- [x] Créer `game-systems/core/ISheetComponentProps.ts`
- [x] Créer `game-systems/simple-jdr/adapter.ts`
- [x] Créer `game-systems/simple-jdr/index.ts` (registration lazy component)
- [x] Ajouter `import './simple-jdr'` dans `game-systems/index.ts`
- [x] Ajouter `import 'src/game-systems'` dans `boot/data.ts` (registration au démarrage)
- [x] Refactoriser `CharacterSheetDialog.vue` → `<component :is="sheetComponent">`
- [x] Refactoriser `GameCombatPanel.vue` → appels adapter
- [x] Ouvrir `vfxTypes.ts` : passer `VFXEffectType = string`

---

## 5. Standardisation des interfaces

### 5.1 Interface backend

```csharp
// Contrat minimal. Chaque système implémente ces 3 points.
public interface IGameSystem
{
    string Key { get; }
    string Label { get; }
    string? Description { get; }

    // Reçoit le JSON courant de la fiche + un patch partiel.
    // Retourne le nouveau JSON complet avec tous les dérivés calculés.
    // Lance AppException(400) si données invalides.
    string ComputeSheet(string? currentSheetData, string patchJson);

    // Extrait la défense depuis sheetData pour les jets d'attaque.
    int GetDefense(string sheetData);
}
```

**Convention de sérialisation** : toujours camelCase, `JsonNamingPolicy.CamelCase`. Le frontend envoie du camelCase, le backend répond du camelCase.

### 5.2 Interfaces frontend — Core

```typescript
// game-systems/core/IGameSystemAdapter.ts
export interface IGameSystemAdapter {
  getInitiativeBonus(sheetData: string): number
  getHp(sheetData: string): { current: number; max: number }
  getDefense(sheetData: string): number
  getSummary(sheetData: string): SheetSummary
  getVfxEffects(): string[]
}

// game-systems/core/ISheetComponentProps.ts
export interface SheetComponentProps {
  characterId: number
  sheetData: string
  canEdit: boolean
  campaignId: number
  authorId: number
  compact: boolean
  inCombat: boolean
  target: CombatTarget | null
}

export interface SheetComponentEmits {
  (event: 'updated', patchJson: string): void
  (event: 'summary', summary: SheetSummary): void
}

// game-systems/core/GameSystemRegistry.ts
export interface GameSystemFrontend {
  key: string
  label: string
  sheetComponent: Component
  adapter: IGameSystemAdapter
}
```

### 5.3 Interfaces partagées (déjà existantes, à ne pas modifier)

```typescript
// game-systems/sheetSummary.ts
export interface SheetResourceSummary {
  key: string
  current: number
  max: number
  color: 'hp' | 'mana' | 'vigueur' | 'default'
}
export interface SheetSummary {
  resources: SheetResourceSummary[]
}

// game-systems/combatTypes.ts
export interface CombatTarget {
  participantId: string
  characterId?: string
  name: string
  defense?: number
  currentHp?: number
  maxHp?: number
}
```

### 5.4 Patron de composition — adapter

L'adapter est le pont entre `sheetData: string` (JSON opaque) et la logique core. Il isole le parsing dans le module système :

```
Core                           Module
─────────────────              ──────────────────────────────
adapter.getHp(sheetData) ───→  parseSheet(sheetData).hpCurrent
                                          ↑
                               Seul le module connaît
                               la structure de sheetData
```

### 5.5 Registre frontend — implémentation complète

```typescript
// game-systems/core/GameSystemRegistry.ts
import type { Component } from 'vue'
import type { IGameSystemAdapter } from './IGameSystemAdapter'

export interface GameSystemFrontend {
  key: string
  label: string
  sheetComponent: Component
  adapter: IGameSystemAdapter
}

class GameSystemFrontendRegistry {
  private readonly map = new Map<string, GameSystemFrontend>()

  register(def: GameSystemFrontend): void {
    if (this.map.has(def.key)) {
      console.warn(`[GameSystemRegistry] Système déjà enregistré : ${def.key}`)
      return
    }
    this.map.set(def.key, def)
  }

  get(key: string): GameSystemFrontend | undefined {
    return this.map.get(key)
  }

  getLabel(key: string): string {
    return this.map.get(key)?.label ?? key
  }

  has(key: string): boolean {
    return this.map.has(key)
  }

  keys(): string[] {
    return Array.from(this.map.keys())
  }
}

// Singleton module-level — même pattern que vfxBus
export const gameSystemRegistry = new GameSystemFrontendRegistry()
```

---

## 6. Gestion des composants génériques

### 6.1 Ce qui reste global (core)

| Composant / Module | Pourquoi global |
|-------------------|-----------------|
| `CharacterSheetDialog.vue` | Conteneur shell : onglets Fiche/Inventaire, draggable, persistance position |
| `GameCombatPanel.vue` | Initiative tracker, HP bars, tour de jeu |
| `GameActorsPanel.vue` | Liste tokens/personnages, filtre, sélection |
| `vfxBus.ts` | Infrastructure événements VFX |
| `sheetSummary.ts` | Interface de résumé de ressources |
| `combatTypes.ts` | Interface cible de combat |
| Stores Pinia | characterStore, tokenStore, campaignStore — données, pas logique système |
| Layouts, modales, navigation | Infra UI générique |

### 6.2 Ce qui est spécifique à un système

| Artefact | Pourquoi spécifique |
|---------|-------------------|
| `[System]CharacterSheet.vue` | Structure de fiche propre au système |
| `[System]Sheet` (types.ts) | Champs de données propres au système |
| `[System]Adapter` | Extraction de données depuis le format de fiche |
| `[System]GameSystem.cs` | Règles de validation et calcul des dérivés |
| Formules de dés | Dépendent des stats du système |
| VFX mappings | Dépendent des sorts/techniques du système |

### 6.3 Rendre un composant core extensible — le slot d'extension

Pour injecter du comportement spécifique dans un composant générique sans créer de couplage :

**Patron 1 : Composition via adapter (recommandé)**

```typescript
// GameCombatPanel.vue — core
const adapter = computed(() =>
  gameSystemRegistry.get(campaignStore.currentCampaign?.gameSystemKey ?? '')?.adapter
)

// Usage — zéro import système
const hp = computed(() =>
  adapter.value?.getHp(token.character?.sheetData ?? '')
    ?? { current: 0, max: 0 }
)
```

**Patron 2 : Slot Vue pour UI extensible**

Si un composant core doit afficher une zone spécifique au système :

```vue
<!-- core : CharacterSheetDialog.vue -->
<template>
  <!-- Zone fixe core -->
  <div class="sheet-header">...</div>
  
  <!-- Zone extensible par le système -->
  <slot name="sheet-content">
    <!-- Fallback si aucun système enregistré -->
    <div class="no-system">Aucune fiche disponible</div>
  </slot>
</template>
```

```vue
<!-- Utilisation dans le parent -->
<CharacterSheetDialog>
  <template #sheet-content>
    <component :is="sheetComponent" v-bind="sheetProps" />
  </template>
</CharacterSheetDialog>
```

**Patron 3 : `defineAsyncComponent` pour chargement lazy**

```typescript
// Evite de charger tous les systèmes au démarrage
sheetComponent: defineAsyncComponent(
  () => import('./SimpleJdrCharacterSheet.vue')
)
```

Les fiches des systèmes non utilisés ne sont jamais chargées.

### 6.4 Éviter les `if (system === ...)`

**Règle** : dès qu'une condition `if (key === 'system-x')` apparaît dans du code core, c'est une violation d'isolation. La solution est toujours l'une de ces trois :

| Situation | Solution |
|-----------|----------|
| Logique différente par système | Déléguer à `adapter.[method]()` |
| Composant différent par système | Charger via `gameSystemRegistry.get(key).sheetComponent` |
| Données différentes par système | Encapsuler dans `parseSheet()` propre au module |

---

## 7. Bonnes pratiques d'extensibilité

### 7.1 Patterns recommandés

**Registry + Strategy** (backend et frontend)
- Un registre central, chaque système s'enregistre au démarrage
- Le code appelant fait `registry.get(key).doSomething()` sans jamais switcher sur la clé

**Patch JSON partiel**
- Ne jamais envoyer la fiche complète au backend lors d'une édition
- Envoyer uniquement les champs modifiés : `{ "force": 3 }`
- Le backend merge avec les données existantes → zéro risque d'écrasement

**Chargement lazy**
- `defineAsyncComponent` pour les fiches de personnage
- Un système non utilisé dans la session courante ne charge aucun code frontend

**Parser défensif**
- `parseSheet` retourne toujours une valeur par défaut valide en cas de JSON malformé
- Protège contre les migrations de données ou les fiches créées par une version antérieure du système

### 7.2 Anti-patterns à éviter

| Anti-pattern | Pourquoi | Alternative |
|-------------|---------|-------------|
| `if (key === 'simple-jdr')` dans le core | Cassé à chaque nouveau système | Adapter + registry |
| `switch(key)` dans le core | Idem | Adapter + registry |
| Import direct d'un module système dans le core | Couplage fort | Lazy import via registry |
| Union fermée `type VFXEffectType = 'hit' \| 'frost' \| ...` | Modifiée par chaque système | `string` avec convention |
| `GAME_SYSTEM_KEYS = ['simple-jdr']` maintenu à la main | Désynchronisation frontend/backend | Dériver du registre ou d'un appel API |
| Logique de règles dans un store Pinia | Les stores = données, pas règles | Adapter ou service dédié |
| Fiche complète persistée en DB (table dédiée) | Migration à chaque changement de champ | JSONB + `ComputeSheet` |

### 7.3 Règles de découplage

1. **Le core n'importe jamais un module système** — sens unique : module → core.
2. **Un module système n'importe pas un autre module système** — pas de dépendance entre systèmes.
3. **Les stores ne contiennent pas de logique système** — ils stockent `sheetData: string` opaque.
4. **`sheetData` est traité comme une boîte noire par le core** — seul le module sait le parser.
5. **Toute règle métier système vit dans `[System]GameSystem.cs`** — jamais dans les services core.

### 7.4 Stratégie de versioning des fiches

Le format de `sheetData` peut évoluer au fil des mises à jour d'un système. Pour gérer les migrations :

```typescript
// types.ts du module — migration transparente au parsing
export function parseSheet(raw: string | null | undefined): SimpleJdrSheet {
  if (!raw) return defaultSheet()
  const data = JSON.parse(raw)

  // Migration v1 → v2 : pvMax renommé en hpMax
  if ('pvMax' in data && !('hpMax' in data)) {
    data.hpMax = data.pvMax
    delete data.pvMax
  }

  return { ...defaultSheet(), ...data }
}
```

Le backend fait de même dans `ComputeSheet` : parse le JSON existant avec migrations, puis recalcule.

### 7.5 Stratégie de compatibilité

- `gameSystemKey` est stocké sur la campagne et ne change jamais après création.
- Si un système est retiré, les campagnes existantes gardent leur `gameSystemKey`. Il faut soit garder le système en mode lecture seule (`readonly: true` sur l'interface), soit fournir un système de migration de données.
- Ne jamais changer la valeur de `Key` d'un système existant. C'est un identifiant stable.

---

## 8. Exemple complet — système "Chroniques Obscures"

> Système fictif illustrant chaque étape du pipeline. Sert de template copier-coller.

**Prémisse** : système narratif minimaliste. 3 attributs (Corps, Esprit, Âme), un seul type de ressource (Points de Destin), pas de classes ni de sorts.

### 8.1 Backend

```csharp
// backend/Noctaris/GameSystems/ChroniquesObscures/ChroniquesObscuresGameSystem.cs
namespace Noctaris.GameSystems.ChroniquesObscures;

public class ChroniquesObscuresGameSystem : IGameSystem
{
    public string Key => "chroniques-obscures";
    public string Label => "Chroniques Obscures";
    public string? Description => "Système narratif à 3 attributs et Points de Destin";

    public string ComputeSheet(string? currentSheetData, string patchJson)
    {
        var sheet = currentSheetData is null
            ? new CoSheet()
            : JsonSerializer.Deserialize<CoSheet>(currentSheetData, _opts) ?? new CoSheet();

        ApplyPatch(sheet, patchJson);

        // Invariant : aucun attribut > 5, somme <= 9
        if (sheet.Corps + sheet.Esprit + sheet.Ame > 9)
            throw new AppException("La somme des attributs ne peut dépasser 9", 400);

        // Dérivés
        sheet.DestiMax = 3 + sheet.Ame;
        sheet.Defense = 8 + sheet.Corps;

        // Clamp ressources
        sheet.DestiCurrent = Math.Clamp(sheet.DestiCurrent, 0, sheet.DestiMax);

        return JsonSerializer.Serialize(sheet, _opts);
    }

    public int GetDefense(string sheetData)
    {
        var sheet = JsonSerializer.Deserialize<CoSheet>(sheetData, _opts);
        return sheet?.Defense ?? 8;
    }

    private static void ApplyPatch(CoSheet sheet, string patchJson)
    {
        var patch = JsonNode.Parse(patchJson)?.AsObject();
        if (patch is null) return;
        foreach (var (key, value) in patch)
        {
            switch (key)
            {
                case "corps": sheet.Corps = value?.GetValue<int>() ?? sheet.Corps; break;
                case "esprit": sheet.Esprit = value?.GetValue<int>() ?? sheet.Esprit; break;
                case "ame": sheet.Ame = value?.GetValue<int>() ?? sheet.Ame; break;
                case "destiCurrent": sheet.DestiCurrent = value?.GetValue<int>() ?? sheet.DestiCurrent; break;
            }
        }
    }

    private static readonly JsonSerializerOptions _opts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };
}

// DTO interne (non exposé)
internal class CoSheet
{
    public int Corps { get; set; } = 2;
    public int Esprit { get; set; } = 2;
    public int Ame { get; set; } = 2;
    public int DestiMax { get; set; } = 5;
    public int DestiCurrent { get; set; } = 5;
    public int Defense { get; set; } = 10;
}
```

```csharp
// Program.cs — ajouter 1 ligne
builder.Services.AddSingleton<IGameSystem, ChroniquesObscuresGameSystem>();
```

### 8.2 Frontend — types.ts

```typescript
// game-systems/chroniques-obscures/types.ts
export interface CoSheet {
  corps: number
  esprit: number
  ame: number
  destiMax: number
  destiCurrent: number
  defense: number
}

export function defaultSheet(): CoSheet {
  return { corps: 2, esprit: 2, ame: 2, destiMax: 5, destiCurrent: 5, defense: 10 }
}

export function parseSheet(raw: string | null | undefined): CoSheet {
  if (!raw) return defaultSheet()
  try { return { ...defaultSheet(), ...JSON.parse(raw) } }
  catch { return defaultSheet() }
}
```

### 8.3 Frontend — adapter.ts

```typescript
// game-systems/chroniques-obscures/adapter.ts
import type { IGameSystemAdapter } from '../core/IGameSystemAdapter'
import type { SheetSummary } from '../core/sheetSummary'
import { parseSheet } from './types'
import { rollD20 } from '@/utils/dice'

class CoAdapter implements IGameSystemAdapter {
  getInitiativeBonus(sheetData: string): number {
    return parseSheet(sheetData).esprit
  }

  getHp(sheetData: string) {
    // Chroniques Obscures n'a pas de HP — retourner Points de Destin
    const s = parseSheet(sheetData)
    return { current: s.destiCurrent, max: s.destiMax }
  }

  getDefense(sheetData: string): number {
    return parseSheet(sheetData).defense
  }

  getSummary(sheetData: string): SheetSummary {
    const s = parseSheet(sheetData)
    return {
      resources: [
        { key: 'destin', current: s.destiCurrent, max: s.destiMax, color: 'default' }
      ]
    }
  }

  getVfxEffects(): string[] {
    return ['chroniques-obscures:destin_burn', 'chroniques-obscures:revelation']
  }
}

export const coAdapter = new CoAdapter()
```

### 8.4 Frontend — composant de fiche (squelette)

```vue
<!-- game-systems/chroniques-obscures/CoCharacterSheet.vue -->
<script setup lang="ts">
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import { parseSheet, type CoSheet } from './types'
import { computed } from 'vue'

const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const sheet = computed(() => parseSheet(props.sheetData))

function patch(fields: Partial<CoSheet>) {
  emit('updated', JSON.stringify(fields))
}

function updateDesti(val: number) {
  patch({ destiCurrent: val })
}
</script>

<template>
  <div class="co-sheet">
    <!-- Attributs -->
    <div class="attrs">
      <div class="attr" v-for="attr in ['corps', 'esprit', 'ame']" :key="attr">
        <span class="label">{{ attr }}</span>
        <span class="value">{{ (sheet as any)[attr] }}</span>
      </div>
    </div>

    <!-- Points de Destin -->
    <div class="destin">
      <q-badge color="purple">Destin {{ sheet.destiCurrent }} / {{ sheet.destiMax }}</q-badge>
      <q-btn v-if="canEdit" icon="mdi-minus" @click="updateDesti(sheet.destiCurrent - 1)" />
      <q-btn v-if="canEdit" icon="mdi-plus" @click="updateDesti(sheet.destiCurrent + 1)" />
    </div>
  </div>
</template>
```

### 8.5 Frontend — enregistrement

```typescript
// game-systems/chroniques-obscures/index.ts
import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { coAdapter } from './adapter'

gameSystemRegistry.register({
  key: 'chroniques-obscures',
  label: 'Chroniques Obscures',
  sheetComponent: defineAsyncComponent(() => import('./CoCharacterSheet.vue')),
  adapter: coAdapter,
})
```

```typescript
// game-systems/index.ts — ajouter 1 ligne
import './simple-jdr'
import './chroniques-obscures'  // ← nouvelle ligne
```

### 8.6 Vérification

```
GET /api/gamesystems
→ [
    { "key": "simple-jdr", "label": "Simple JDR" },
    { "key": "chroniques-obscures", "label": "Chroniques Obscures" }  ✓
  ]

Création campagne avec gameSystemKey = "chroniques-obscures"
→ CharacterSheetDialog charge CoCharacterSheet.vue  ✓
→ GameCombatPanel affiche initiative = rollD20() + esprit  ✓
→ HP bar du combat panel = Points de Destin  ✓
```

---

## 9. Vision long terme

### 9.1 Gestion de nombreux systèmes

L'architecture registry supporte N systèmes sans dégradation, à condition que :

- **Chaque système est lazy-loadé** — `defineAsyncComponent` garantit que seul le système actif de la session est en mémoire.
- **Le registre reste un Map simple** — O(1) lookup, O(N) iteration pour les listes déroulantes.
- **Pas de code core modifié pour N+1 systèmes** — seul `game-systems/index.ts` reçoit une ligne d'import.

Pour des dizaines de systèmes, envisager un découpage par paquet :

```typescript
// Chargement conditionnel par famille de système
if (needsMySystem) {
  await import('./my-system')
  await import('./pathfinder-2e')
}
```

### 9.2 Garder le core indépendant

**Règle de dépendance stricte :**

```
game-systems/core/  →  (aucune dépendance sortante vers les modules)
game-systems/[x]/   →  peut importer core/ mais pas les autres modules
composants core/    →  importent core/ uniquement
```

Pour vérifier automatiquement : configurer ESLint `import/no-restricted-paths` :

```json
{
  "rules": {
    "import/no-restricted-paths": ["error", {
      "zones": [{
        "target": "./src/game-systems/core",
        "from": "./src/game-systems/simple-jdr"
      }]
    }]
  }
}
```

### 9.3 Évolutions futures possibles

| Évolution | Impact architecture | Effort |
|-----------|--------------------|----|
| Système avec 2 types de fiches (PJ/PNJ) | Ajouter `npcSheetComponent?` à `GameSystemFrontend` | Faible |
| Système avec règles de combat spécifiques | Ajouter `combatAdapter?: ICombatAdapter` | Moyen |
| Macro système (jets automatisés) | Ajouter `macros?: MacroDefinition[]` à la registration | Moyen |
| Marketplace de systèmes (plugins distants) | Registry chargeable depuis une URL JSON | Élevé |
| Système avec assets propres (icônes, sons) | Convention `assets/` dans le dossier module | Faible |
| Multi-système par campagne | Champ `characters.gameSystemKeyOverride?` | Élevé |

### 9.4 Maintenabilité sur plusieurs années

**Isolation testable** : chaque `[System]GameSystem.cs` est testable unitairement (input JSON → output JSON attendu) sans aucune dépendance au reste de l'application. C'est la couche la plus critique à tester.

**Deprecation d'un système** : ajouter `deprecated: true` sur `GameSystemFrontend` et `IGameSystem`. Le core peut afficher un bandeau d'avertissement, bloquer la création de nouvelles campagnes avec ce système, sans supprimer le support pour les campagnes existantes.

**Documentation système** : chaque module doit maintenir un `README.md` dans son dossier décrivant ses règles, ses formules et son format de `sheetData`. C'est la documentation de référence pour les bugs et migrations.

```
game-systems/
├── simple-jdr/
│   ├── README.md   ← Règles, formules, format JSON de la fiche, historique des migrations
│   └── ...
```

**Convention de changelog** : toute modification du format de `sheetData` (renommage de champ, nouveau champ obligatoire, suppression) doit être documentée dans le `README.md` du module avec la version et la migration appliquée dans `parseSheet`.

---

*Document rédigé sur la base d'un audit complet du code source de Noctemyr (juin 2026). À mettre à jour lors de chaque ajout de système ou refactoring de l'architecture core.*
