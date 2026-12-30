# Add a game system

A system is a **module**: a class on the server, a folder in the front end. The rest of the app does not know it by name, and no migration is needed.

The example creates "Lanternes", with two abilities and hit points. For a real model, read `simple-jdr`, the smallest one.

::: tip Do you need code?
The [generic system](/systems/generic) covers many games without a line. A module makes sense when the sheet must compute or show things of its own.
:::

## 1. The server

`backend/Noctaris/GameSystems/LanternesGameSystem.cs`:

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

- `ComputeSheet` receives the sheet and **what changes**, and returns the whole sheet. This is where you validate and compute.
- Combat reads `pvCurrent` and `pvMax`. With other names, override `GetHp` and `GetHpPatch`.
- `HpChangePatch` allows a damage rule of your own.

Register it in `Program.cs`, with the others:

```csharp
builder.Services.AddSingleton<IGameSystem, LanternesGameSystem>();
```

From the next start, it is offered when a campaign is created.

## 2. The front-end folder

`frontend/src/game-systems/lanternes/`:

| File | Role |
|---|---|
| `index.ts` | The registration |
| `types.ts` | The shape of the sheet |
| `adapter.ts` | What the app reads from the sheet |
| `LanternesCharacterSheet.vue` | The sheet |
| `i18n.ts` | Its texts, in French and in English |
| `rules.fr.md`, `rules.en.md` | The rules, for the players |
| `logo.svg` | A square emblem |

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

`getSummary` gives the main gauges of the sheet: hit points, and others if your game has any (`mana`, `vigueur`).

::: warning Two sides, one calculation
Hit points, defence and initiative are computed on the server **and** read by the adapter. Always change both.
:::

### `i18n.ts`

```ts
export default {
  fr: { corps: 'Corps', flamme: 'Flamme' },
  en: { corps: 'Body', flamme: 'Flame' },
}
```

### The sheet

It receives `SheetComponentProps` and emits `updated` with what changes:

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

- **Only save keys**, never a label: the same sheet is read in both languages.
- `compact` is true during a combat, where the sheet is narrow. It is also used on phones: adapt it with `@container sheet`, not with the width of the screen.
- To roll dice, follow `simple-jdr/sheet/`.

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

Finally, add `import './lanternes'` in `game-systems/index.ts`.

## 3. The rules

`rules.fr.md` and `rules.en.md` are read in the game, in a narrow panel: short `##` and `###` titles, tables of three columns at most. They say what the sheet **does**: change them together.

Give them a page on this site, in `docs/<language>/systems/`.

## 4. Going further

| Need | Extension point |
|---|---|
| Settings per campaign | `DefaultConfig`, `NormalizeConfig` on the server. See `generic` |
| A catalogue of creatures | `actorCatalog`. See `srd5e` |
| A reward at the end of a combat | `combatReward` |
| Colours of its own for the sheet | `theme` |
| Shortcuts for the rolls of the sheet | `actions` |

One is missing? Suggest a new extension point, rather than an `if (key === 'lanternes')` in the common code.

### Shortcuts

Without any work, your system already has free rolls in the [shortcut bar](/play/quick-bar). To offer the rolls of the sheet, export `useSheetActions` in `actions.ts`, and add `actions: () => import('./actions')` when registering:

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

- The app calls it with the **sheet closed**, on the sheet up to date: the rolls must live outside the components, in `sheet/`, as in `vestigia`.
- `key` is saved with the shortcut. Do not translate it, do not reuse it for something else.
- `disabled` greys the action when it is not possible.
- On the sheet, `data-shortcut="stat.corps"` on the button lets people add it with a right click.

## 5. Before you submit

- A check in `tests/integration/services.mjs`: creation, calculations, limits, initiative.
- The right to publish this game: your own, or an open licence. Protected names or texts will be refused.
- `npx vue-tsc --noEmit`, `npm run lint`, `dotnet build`.
