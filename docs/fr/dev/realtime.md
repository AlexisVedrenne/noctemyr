# Le temps réel

Un hub SignalR : `/api/hubs/game?access_token=…`.

## Les groupes

| Groupe | Reçoit |
|---|---|
| `campaign:{id}` | Ce qui concerne la campagne : chat, combat, personnages |
| `stage:{id}` | Ce qui se passe sur un niveau : jetons, murs, météo |
| `…:gm` | Le MJ seulement |
| `…:players` | Les joueurs seulement |
| `user:{id}` | Une personne |

::: danger La règle à retenir
Une donnée réservée au MJ part au sous-groupe **`:gm`**, jamais au groupe commun. La cacher dans l'interface ne protège rien : elle est dans le navigateur.
:::

Exemple : avec les PV masqués, `:gm` reçoit les vrais chiffres, `:players` reçoit 0 / 0.

## D'une action à l'écran des autres

1. Le client appelle l'API en REST, avec un en-tête `X-Client-Id`.
2. Le service enregistre, puis appelle `IRealtimeNotifier`.
3. Chaque client reçoit l'événement. Celui qui a agi reconnaît son identifiant et l'ignore : il a déjà le changement.

Sans cet en-tête, on diffuse quand même.

## Ajouter un événement

Un fichier par domaine, aux mêmes noms des deux côtés :

1. `Hubs/GameHub.cs` : la méthode dans `IGameClient`.
2. `Services/Realtime/Contracts/IRealtimeNotifier.<Domaine>.cs` et `Notifier/RealtimeNotifier.<Domaine>.cs` : la méthode `Broadcast…`.
3. `frontend/src/realtime/events/<domaine>.ts` : son type et sa ligne dans la liste du bas. Si vous l'oubliez, la vérification des types échoue.
4. Le composable qui l'écoute, dans `composables/realtime/`.

## Ce qui n'est pas enregistré

Pings, curseurs, règle, dessins et voix passent par le hub sans toucher à la base. Leur fréquence est limitée **côté serveur**, et l'identité de l'expéditeur vient de sa connexion, jamais du message.

## Pièges

- **SignalR n'envoie pas les `null`.** Quand un champ a été vidé, il est absent : le client doit le remettre à `null` lui-même.
- **Après une coupure**, le client se reconnecte, rejoint ses groupes et recharge tout. N'écrivez rien qui suppose avoir reçu chaque événement.
- `realtime.setHandlers` **ajoute** des abonnés. Appelé pendant le `setup`, il se désabonne seul ; après un `await`, gardez la fonction rendue et appelez-la au démontage.
- Retirer un membre ou changer son rôle ferme ses connexions à la campagne : sinon, il garderait ses groupes.
