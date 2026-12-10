# Types de personnage propres à chaque compte — analyse

> Après essai (10 déc. 2026), l'utilisateur ne veut **pas** d'onglet dans le profil : création, renommage et suppression se font dans la liste « Type de personnage » de la fenêtre du personnage (propriétaire de l'univers). Le tableau du §4 décrit encore l'onglet prévu au départ.
>
> État : **fait** (10 déc. 2026) : `821808f` analyse, `dab8a1c` migration 53, `52ab336` serveur + tests, `9744192` front. Vérifié : 5 suites d'intégration (148 / 42 / 10 / 304 / 55), conversion des anciens types testée sur une base qui imite l'ancienne (aucun personnage perdu, chacun sur un type du propriétaire de son univers, second démarrage sans effet), Playwright `typesv` 20/20, `f7v`, `sharedv` rejoués. Décisions — **plus de liste commune** ; réponses aux questions du §5 = les propositions recommandées (« go » de l'utilisateur) : Q1 types du propriétaire de l'univers, Q2 copie de tous les types actuels à chaque propriétaire d'univers, Q3 « Personnage joueur », « PNJ », « Créature » pour un compte neuf, Q4 type de remplacement, Q5 colonne facultative + conversion au démarrage.

## 1. Objectif

Aujourd'hui les types de personnage sont communs à toute l'instance et seul le super-admin les gère : s'il en manque, il faut lui demander. Un MJ sans type ne peut créer aucun personnage, et rien ne lui dit pourquoi (F7-3 de `documents/audit/audit-ux-game.md`, reporté pour ce chantier).

**Décision de l'utilisateur (10 déc. 2026)** : les types appartiennent à **un compte**. Chaque compte crée, renomme et supprime les siens, et les utilise dans ses campagnes. Plus de types globaux, plus de gestion par le super-admin.

## 2. Existant

**Backend**
- `CharacterType` : `Id`, `Name`, `Characters`, dates. Pas de propriétaire.
- `Character.Type` obligatoire, FK `TypeId` en **cascade** : supprimer un type supprimerait ses personnages. `CharacterTypeService.DeleteCharacterType` l'empêche en refusant (409) un type encore utilisé.
- Nom : obligatoire, 50 caractères au plus, **unique sur toute l'instance** (insensible à la casse).
- `CharacterTypeController` : lecture pour tout compte connecté ; création, renommage, suppression réservés au **SuperAdmin**.
- `CharacterService` (création, modification) : n'importe quel type existant est accepté.
- Aucun type créé d'office. Le type n'est qu'une étiquette : aucune règle de jeu ne le lit.

**Frontend**
- `stores/characterType.ts` : `fetchAll` au démarrage (`useInitData`), liste globale.
- Utilisé par : `CharacterForm.vue` (création), `CharacterGeneralTab.vue` (configuration), `GameActorsPanel.vue` (filtres par type), affichage du nom (`ActorRow`, fiche, lore de l'univers, « Mes personnages »).
- `pages/admin/CharacterTypesPage.vue` : gestion par le super-admin.

**Tests** : `services.mjs` et `access-control.mjs` créent des types en super-admin : à adapter.

## 3. Modèle proposé

```
CharacterType
+ OwnerId  FK User (cascade : un compte supprimé emporte ses types)
  nom unique par compte (insensible à la casse) ; deux comptes peuvent avoir chacun « Gobelin »
```

- **Types d'une campagne** = ceux du **propriétaire de l'univers** de la campagne (voir Q1), plus le **type actuel** du personnage s'il est différent. Ce dernier cas est rare (données converties, personnage partagé) ; sans lui, le sélecteur s'afficherait vide et bloquerait l'enregistrement.
- **Contrôle serveur** (création et modification d'un personnage) : le type doit être un type de la campagne (règle ci-dessus), sinon 400.
- **Pourquoi la cascade compte → types ne supprime rien d'inattendu** : les personnages d'un univers utilisent les types de son propriétaire. Supprimer ce compte supprime déjà ses univers, donc ces personnages.
- **Conversion des types existants** : voir Q2 et Q5.
- **Compte neuf** : quelques types créés d'office (Q3), pour qu'un nouveau MJ ne soit jamais bloqué.

## 4. Inventaire des changements

| Endroit | Changement |
|---|---|
| `Entities/CharacterType` + `NoctarisContext` | `OwnerId` + `Owner`, FK vers `User`, index (OwnerId, nom) |
| Conversion des données existantes | Q5 |
| `CharacterTypeRepository` | types d'un compte ; types d'une campagne ; unicité par compte |
| `CharacterTypeService` / `Controller` | `GET mine` ; `GET campaign/{id}` (membre) ; créer / renommer / supprimer **ses** types (tout compte, **404** sur le type d'un autre) ; suppression avec remplacement (Q4) ; plus rien de réservé au SuperAdmin |
| Création d'un compte (`AuthService` : bootstrap, inscription, invitation) | types par défaut (Q3) |
| `CharacterService` | type accepté seulement s'il est un type de la campagne ou le type actuel |
| `CharacterTypeDto` | + `ownerId` |
| `Localization/MessageTranslator.cs` | nouveaux messages |
| `stores/characterType.ts` | `load` (mes types), `fetchForCampaign(campaignId)`, `createType`, `renameType`, `removeType(id, replacementId)` |
| `CharacterForm` / `CharacterGeneralTab` → `CharacterTypeSelect.vue` | types de la campagne + type actuel ; pour le propriétaire de l'univers : nom + Entrée = nouveau type, crayon / corbeille sur chaque type (`CharacterTypeRenameDialog`, `CharacterTypeDeleteDialog`) |
| `GameActorsPanel` | filtres sur les types présents dans la liste |
| Gestion de ses types | ~~onglet du profil~~ : fait puis retiré à la demande de l'utilisateur ; tout se gère dans la liste du sélecteur |
| `pages/admin/CharacterTypesPage.vue` | supprimée (tuile admin retirée) |
| i18n FR / EN | toutes les chaînes |
| Tests | vérifications dans `services.mjs` (portée, unicité par compte, droits, types d'une campagne, remplacement, types par défaut) + suites existantes adaptées + conversion testée à la main + script Playwright `typesv` |

## 5. Questions

Proposition recommandée en premier.

- **Q1. Une campagne a plusieurs MJ (propriétaire de l'univers + MJ invités) : quels types ?**
  - (a) **Recommandé** : ceux du **propriétaire de l'univers**. Les MJ invités les utilisent, seul le propriétaire en crée et les gère. Une seule liste par univers, cohérente pour tous ses MJ.
  - (b) Ceux de tous les MJ de la campagne réunis, chacun gérant les siens.
- **Q2. Les types globaux qui existent aujourd'hui (sur ton instance) ?**
  - (a) **Recommandé** : chaque compte qui possède un univers reçoit **sa copie de tous les types actuels** ; les personnages passent sur la copie du propriétaire de leur univers ; les types globaux sont ensuite supprimés. Rien ne change à l'écran, chacun peut ensuite trier sa liste.
  - (b) Chaque propriétaire ne reçoit que les types que ses personnages utilisent déjà.
- **Q3. Types créés d'office pour un compte neuf ?**
  - (a) **Recommandé** : « Personnage joueur », « PNJ », « Créature » (modifiables et supprimables ensuite).
  - (b) Aucun : le MJ crée les siens avec « + Nouveau type » (la liste vide explique quoi faire).
  - (c) Une autre liste (à donner).
- **Q4. Supprimer un type encore utilisé ?**
  - (a) **Recommandé** : la fenêtre demande un **type de remplacement** parmi les siens ; ses personnages y passent, puis le type est supprimé. Rien n'est bloqué, rien n'est perdu.
  - (b) Refus tant qu'il sert, comme aujourd'hui.
- **Q5. Technique de conversion des données existantes** (Q2) : la colonne `OwnerId` ne peut pas être obligatoire tant que les types actuels n'ont pas de propriétaire.
  - (a) **Recommandé** : colonne facultative en base, **conversion faite au démarrage du serveur** (une fois, sans effet ensuite) ; le code n'écrit jamais de type sans propriétaire. Aucune migration écrite à la main.
  - (b) Colonne obligatoire, en ajoutant la conversion SQL dans la migration générée (contraire à la règle « jamais de migration modifiée à la main » : seulement avec ton accord explicite).

## 6. Plan (un commit par étape)

1. **Analyse** : ce document, réponses aux questions. ← ici
2. **Entité + migration** : `CharacterType.OwnerId` + config EF ; build ; **donner la commande** `cd backend/Noctaris && dotnet ef migrations add AddCharacterTypeOwner` puis `dotnet ef database update` ; attendre que l'utilisateur la lance. Migration 53 dans `CLAUDE.md`.
3. **Serveur** : conversion au démarrage, portée par compte, droits, unicité, contrôle du type d'un personnage, suppression avec remplacement, types par défaut d'un compte neuf. Messages traduits. Vérifications ajoutées à `services.mjs` (rubrique « character types » : portée par compte, unicité, droits, types d'une campagne, remplacement), suites existantes adaptées (types créés par le MJ de la campagne).
4. **Front** : sélecteur + « Nouveau type », onglet du profil, page admin retirée, filtres du panneau Acteurs, i18n.
5. **Vérifications** : suites d'intégration, Playwright (propriétaire + MJ invité + joueur), captures, scripts voisins (`f7v`, `sharedv`), conversion testée sur une copie de base avec des types globaux.
6. **Docs** : `CLAUDE.md`, roadmap, F7-3 marqué corrigé dans l'audit, mémoire.
