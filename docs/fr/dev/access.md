# Droits d'accès

## Deux sortes de rôles

- **De compte** : `Player`, `Admin`, `SuperAdmin`. Pour l'administration seulement.
- **De campagne** : `Player`, `GameMaster`, `Observer`. Pour tout le reste.

Le propriétaire d'un univers est MJ de ses campagnes, toujours.

## Vérifier

Chaque route de contenu commence par `ICampaignAccessService` :

```csharp
[HttpPut("stage/{stageId}/weather")]
[Authorize]
public async Task<IActionResult> UpdateWeather(Guid stageId, [FromBody] UpdateWeatherRequest request)
{
    await _access.EnsureStageGameMasterAsync(stageId, UserId);
    // …
}
```

`[Authorize]` dit seulement que la personne est connectée. Oublier la ligne suivante ouvre la donnée à toute l'instance.

## Les règles

| Qui | Peut |
|---|---|
| Membre | Lire |
| MJ | Écrire |
| Joueur | Agir avec ses personnages et ses jetons, ouvrir une porte non verrouillée |

- **Le statut compte** : `PlayerActionScope` dit si une action de joueur exige une campagne en cours (`Map`) ou seulement ouverte (`Character`). Le MJ n'est jamais bloqué.
- **Une référence croisée reste dans la campagne** : un escalier, un don ou un ramassage ne peut pas viser celle d'un autre.
- **Refus : 403.** Un 401 déconnecte l'utilisateur.
- Un joueur montré aux autres passe par `OwnerDto`, jamais `UserDto` qui contient l'adresse et les rôles.

## Les sessions

Un jeton JWT de 8 heures. Son compte est revérifié à chaque demande : le désactiver coupe l'accès tout de suite. Les médias et le hub acceptent aussi le jeton dans l'adresse, car une balise `<img>` ne peut pas envoyer d'en-tête.

`tests/integration/access-control.mjs` vérifie tout cela, route par route. Ajoutez-y chaque nouvelle route.
