# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Noctaris VTT
**Generated:** 2026-04-20 11:48:49
**Updated:** 2026-04-23 — palette corrigée (thème JDR réel)
**Category:** SaaS (General)

---

## ⚠️ Deux contextes de design distincts

| Contexte | Fichier | Palette |
|----------|---------|---------|
| **App JDR (jeu)** | `frontend/src/` | Palette chaude orange/or/brun — voir ci-dessous |
| **Site marketing** | _(non implémenté)_ | Palette froide dark (#020617, vert #22C55E) — NE PAS utiliser dans l'app |

**La palette froide bleue/verte du design system original ne s'applique PAS à l'interface de jeu.**

---

## Palette réelle — App JDR

Définie dans `frontend/src/css/quasar.variables.sass` + `theme-dark.css`.

| Rôle | Hex | Variable Quasar |
|------|-----|-----------------|
| Primary | `#e55b13` | `$primary` — orange brûlé |
| Secondary | `#d18a47` | `$secondary` — ambre fumé |
| Accent | `#c9a227` | `$accent` — or ancien |
| Dark page (body bg) | `#0d0906` | `$dark-page` — brun-noir profond |
| Dark card bg | `rgba(25, 15, 8, 0.6)` | `$dark` — bois brûlé (via `body--dark .q-card`) |
| **Texte principal** | **`#f0e4d2`** | **crème chaude — BLANC dans le dark mode** |
| Texte secondaire / muted | `#9a8878` | warm grey lisible |
| Texte très muted | `#8a7868` | uniquement pour hints/placeholders |
| Positive | `#7da63f` | vert mousse |
| Negative | `#b3261e` | rouge sombre |

### Règle critique — texte blanc

> **Le texte dans l'app est `#f0e4d2` (blanc crème chaud).** Ne jamais utiliser du texte secondaire plus sombre que `#8a7868` sur fond dark card, c'est illisible.

---

## Thème Quasar dark (appliqué automatiquement)

Via `body.body--dark` dans `theme-dark.css` :

```css
/* Fond body */
background-color: #0b0704;
color: #f0e4d2;

/* q-card */
background: rgba(25, 15, 8, 0.6);
border-color: rgba(229, 91, 19, 0.25);
box-shadow: 0 0 18px rgba(229, 91, 19, 0.25);

/* q-btn (tous) */
background: linear-gradient(90deg, #e55b13, #d18a47);
color: #fff6e5;

/* q-btn--flat */
background: linear-gradient(90deg, #d8781f, #c9a227);
color: #fff3d2;
border-radius: 9999px;
```

**Conséquence :** utiliser `q-card dark` dans les dialogs → fond brun-noir automatique + bordure orange. Pas besoin de CSS custom pour le fond.

---

## Utilisation des couleurs Quasar dans les composants

```vue
<!-- Inputs -->
<q-input color="accent" dark outlined />  <!-- bordure or au focus -->
<q-input color="primary" dark outlined /> <!-- bordure orange au focus -->

<!-- Boutons -->
<q-btn color="primary" />   <!-- orange brûlé -->
<q-btn color="accent" />    <!-- or ancien -->
<q-btn flat color="grey-6" /> <!-- annuler/secondaire -->

<!-- Toggles -->
<q-toggle color="accent" />  <!-- or -->
<q-toggle color="primary" /> <!-- orange (pour actions destructives/triggers) -->
```

---

## Typography

- **Font Quasar** : Roboto (défaut Quasar)
- **Font design system** : Plus Jakarta Sans (uniquement site marketing)
- **Body size** : 14px
- **Line height** : 1.5

---

## Spacing (hérité Quasar)

| Token | Value |
|-------|-------|
| `q-pa-xs` | 4px |
| `q-pa-sm` | 8px |
| `q-pa-md` | 16px |
| `q-pa-lg` | 24px |
| `q-pa-xl` | 48px |

---

## Borders & accents dans CSS custom

Quand on fait du CSS scoped (hors composants Quasar) :

```css
/* Bordure standard dans dark */
border: 1px solid rgba(229, 91, 19, 0.15);   /* orange teinté discret */
border: 1px solid rgba(229, 91, 19, 0.25);   /* orange teinté visible */

/* Bordure accent gold */
border: 1px solid rgba(201, 162, 39, 0.25);

/* Hover row */
background: rgba(229, 91, 19, 0.05);

/* Séparateur */
border-top: 1px solid rgba(229, 91, 19, 0.08);
```

---

## Style Guidelines

**Style:** Dark fantasy RPG — bois brûlé, forge, parchemin
**Glassmorphism :** optionnel, utiliser `rgba(25, 15, 8, 0.6)` + `backdrop-filter: blur(10px)`

---

## Anti-Patterns (Do NOT Use)

- ❌ **Palette froide** (#020617, #0F172A, #22C55E vert, #60A5FA bleu) dans l'interface de jeu
- ❌ **Texte plus sombre que `#8a7868`** sur fond dark card — illisible
- ❌ Emojis comme icônes — SVG ou Material Icons (Quasar)
- ❌ `cursor:pointer` manquant sur éléments cliquables
- ❌ Transitions absentes (toujours 150-300ms)
- ❌ Contraste < 4.5:1

---

## Pre-Delivery Checklist

- [ ] Texte principal = `#f0e4d2` ou hérité de `body--dark`
- [ ] Texte secondaire ≥ `#8a7868` (jamais plus sombre)
- [ ] Inputs utilisent `color="accent"` ou `color="primary"`
- [ ] Dialogs utilisent `q-card dark` (fond brun auto)
- [ ] Boutons Quasar natifs (`color="primary"/"accent"`)
- [ ] `cursor:pointer` sur tous les éléments cliquables
- [ ] Hover states avec transitions 150-300ms
- [ ] Focus states visibles
- [ ] Pas de palette froide bleue/verte
