# Ajouter un système de jeu

Un système est un **module** : une classe côté serveur, un dossier côté front. Le reste de l'appli ne le connaît pas par son nom, et aucune migration n'est nécessaire.

L'exemple crée « Lanternes », avec deux caractéristiques et des points de vie. Pour un vrai modèle, lisez `simple-jdr`, le plus petit.

::: tip Avez-vous besoin de code ?
Le [système générique](/fr/systems/generic) couvre beaucoup de jeux sans une ligne. Un module se justifie quand la fiche doit calculer ou présenter des choses qui lui sont propres.
:::

## 1. Le serveur

`backend/Noctaris/GameSystems/LanternesGameSystem.cs` :

```csharp
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Noctaris.GameSystems
{
    public class LanternesGameSystem : IGameSystem
    {
        public string Key => "lanternes";
        public string Label => "Lanternes";

        public string ComputeSheet(string? currentSheetData, string patchJson)
        {
            var sheet = string.IsNullOrEmpty(currentSheetData) ? new JsonObject() : JsonNode.Parse(currentSheetData)!.AsObject();
            var patch = JsonNode.Parse(patchJson) as JsonObject ?? new JsonObject();

            // Only known fields, always within their limits: the patch comes from a browser.
            int Read(string key, int min, int max, int start)
            {
                var node = patch[key] ?? sheet[key];
                return node is JsonValue v && v.TryGetValue<int>(out var n) ? Math.Clamp(n, min, max) : start;
            }

            var corps = Read("corps", 1, 6, 2);
            var flamme = Read("flamme", 1, 6, 2);
            var pvMax = 6 + corps * 2;
            return JsonSerializer.Serialize(new { corps, flamme, pvMax, pvCurrent = Read("pvCurrent", 0, pvMax, pvMax) });
        }

        public int GetDefense(string sheetData) => 0;

        public int InitiativeDie => 6;

        public int GetInitiativeBonus(string? sheetData) =>
            string.IsNullOrEmpty(sheetData) ? 0 : JsonNode.Parse(sheetData)?["flamme"]?.GetValue<int>() ?? 0;
    }
}
```

- `ComputeSheet` reçoit la fiche et **ce qui change**, et rend la fiche entière. C'est là qu'on valide et qu'on calcule.
- Le combat lit `pvCurrent` et `pvMax`. Avec d'autres noms, redéfinissez `GetHp` et `GetHpPatch`.
- `HpChangePatch` permet une règle de dégâts propre au système.

Enregistrez-le dans `Program.cs`, avec les autres :

```csharp
builder.Services.AddSingleton<IGameSystem, LanternesGameSystem>();
```

Au démarrage suivant, il est proposé à la création d'une campagne.

## 2. Le dossier du front

`frontend/src/game-systems/lanternes/` :

| Fichier | Rôle |
|---|---|
| `index.ts` | L'enregistrement |
| `types.ts` | La forme de la fiche |
| `adapter.ts` | Ce que l'appli lit de la fiche |
| `LanternesCharacterSheet.vue` | La fiche |
| `i18n.ts` | Ses textes, en français et en anglais |
| `rules.fr.md`, `rules.en.md` | Les règles, pour les joueurs |
| `logo.svg` | Un emblème carré |

### `types.ts`

```ts
export interface LanternesSheet { corps: number; flamme: number; pvMax: number; pvCurrent: number }

const START: LanternesSheet = { corps: 2, flamme: 2, pvMax: 10, pvCurrent: 10 }

/** A sheet never saved is null: show the starting values. */
export function parseSheet(data: string | null | undefined): LanternesSheet {
  return data ? { ...START, ...(JSON.parse(data) as Partial<LanternesSheet>) } : START
}
```

### `adapter.ts`

```ts
import type { IGameSystemAdapter } from '../core/IGameSystemAdapter'
import { parseSheet } from './types'

export const lanternesAdapter: IGameSystemAdapter = {
  getInitiativeDie: () => 6,
  getInitiativeBonus: (data) => parseSheet(data).flamme,
  getHp: (data) => { const s = parseSheet(data); return { current: s.pvCurrent, max: s.pvMax } },
  getHpPatch: (current) => ({ pvCurrent: current }),
  getDefense: () => 0,
  getSummary: (data) => {
    const s = parseSheet(data)
    return { resources: [{ key: 'hp', current: s.pvCurrent, max: s.pvMax, color: 'hp' }] }
  },
}
```

`getSummary` donne les jauges résumées de la fiche : les points de vie, et d'autres si votre jeu en a (`mana`, `vigueur`).

::: warning Deux côtés, un seul calcul
Les points de vie, la défense et l'initiative sont calculés au serveur **et** lus par l'adaptateur. Changez toujours les deux.
:::

### `i18n.ts`

```ts
export default {
  fr: { corps: 'Corps', flamme: 'Flamme' },
  en: { corps: 'Body', flamme: 'Flame' },
}
```

### La fiche

Elle reçoit `SheetComponentProps` et émet `updated` avec ce qui change :

```vue
<template>
  <div>
    <label v-for="stat in STATS" :key="stat">
      {{ st(stat) }}
      <input type="number" min="1" max="6" :value="sheet[stat]" :disabled="!canEdit"
        @change="set(stat, ($event.target as HTMLInputElement).valueAsNumber)" />
    </label>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SheetComponentEmits, SheetComponentProps } from '../core/ISheetComponentProps'
import { useSystemI18n } from '../core/useSystemI18n'
import { parseSheet } from './types'

const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()
const { st } = useSystemI18n('lanternes')

const STATS = ['corps', 'flamme'] as const
const sheet = computed(() => parseSheet(props.sheetData))
const set = (stat: (typeof STATS)[number], value: number) => emit('updated', JSON.stringify({ [stat]: value }))
</script>
```

- **N'enregistrez que des clés**, jamais un libellé : la même fiche se lit dans les deux langues.
- `compact` est vrai pendant un combat, où la fiche est étroite. Elle sert aussi sur téléphone : adaptez-la avec `@container sheet`, pas avec la largeur de l'écran.
- Pour lancer un jet, suivez `simple-jdr/sheet/`.

### `index.ts`

```ts
import { defineAsyncComponent } from 'vue'
import { gameSystemRegistry } from '../core/GameSystemRegistry'
import { lanternesAdapter } from './adapter'
import messages from './i18n'
import logo from './logo.svg'

gameSystemRegistry.register({
  key: 'lanternes',
  label: 'Lanternes',
  sheetComponent: defineAsyncComponent(() => import('./LanternesCharacterSheet.vue')),
  adapter: lanternesAdapter,
  logo,
  summary: { fr: 'Des veilleurs contre la nuit : deux caractéristiques, un dé.', en: 'Watchers against the night: two abilities, one die.' },
  genres: { fr: ['Fantastique'], en: ['Fantasy'] },
  messages,
  loadRules: (locale) => (locale === 'en' ? import('./rules.en.md?raw') : import('./rules.fr.md?raw')).then((m) => m.default),
})
```

Ajoutez enfin `import './lanternes'` dans `game-systems/index.ts`.

## 3. Les règles

`rules.fr.md` et `rules.en.md` se lisent en jeu, dans un panneau étroit : titres courts en `##` et `###`, tableaux de trois colonnes au plus. Elles disent ce que **fait** la fiche : changez-les ensemble.

Ajoutez-leur une page sur ce site, dans `docs/<langue>/systems/`.

## 4. Aller plus loin

| Besoin | Point d'extension |
|---|---|
| Des réglages par campagne | `DefaultConfig`, `NormalizeConfig` au serveur. Voir `generic` |
| Un catalogue de créatures | `actorCatalog`. Voir `srd5e` |
| Une récompense en fin de combat | `combatReward` |
| Des couleurs propres à la fiche | `theme` |
| Des raccourcis pour les jets de la fiche | `actions` |

Il en manque un ? Proposez un nouveau point d'extension, plutôt qu'un `if (key === 'lanternes')` dans le code commun.

### Les raccourcis

Sans rien faire, votre système a déjà les jets libres dans la [barre de raccourcis](/fr/play/quick-bar). Pour y mettre les jets de la fiche, exportez `useSheetActions` dans `actions.ts`, et ajoutez `actions: () => import('./actions')` à l'enregistrement :

```ts
import type { UseSheetActions } from '../core/sheetActions'
import { createSheet } from './sheet/sheetContext'

export const useSheetActions: UseSheetActions = (props) => {
  const { st, sheet, rollStat } = createSheet(props, () => {})
  return () => (['corps', 'flamme'] as const).map((stat) => ({
    key: `stat.${stat}`,
    group: st('stats'),
    label: st(stat),
    icon: 'mdi-dice-d6-outline',
    hint: `${sheet.value[stat]}d6`,
    run: () => rollStat(stat),
  }))
}
```

- L'appli l'appelle **fiche fermée**, avec la fiche à jour : les jets doivent vivre hors des composants, dans `sheet/`, comme dans `vestigia`.
- `key` est enregistrée avec le raccourci. Ne la traduisez pas et ne la réutilisez pas pour autre chose.
- `disabled` grise l'action quand elle n'est pas possible.
- Sur la fiche, `data-shortcut="stat.corps"` sur le bouton permet de l'ajouter d'un clic droit.

## 5. Avant de proposer

- Une vérification dans `tests/integration/services.mjs` : création, calculs, bornes, initiative.
- Le droit de publier ce jeu : le vôtre, ou une licence ouverte. Un nom ou des textes protégés seront refusés.
- `npx vue-tsc --noEmit`, `npm run lint`, `dotnet build`.
