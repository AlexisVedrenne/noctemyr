# Dépannage

Commencez toujours par ces deux commandes :

```bash
docker compose ps
docker compose logs --tail 100 api
```

Chaque service doit être `healthy`.

## Installation

| Problème | Solution |
|---|---|
| Le port 8080 est déjà pris | `NOCTEMYR_PORT=8090` dans `.env` |
| Le serveur refuse de démarrer avec `DOMAIN` | Il manque `POSTGRES_PASSWORD` |
| Erreur de mot de passe de la base après l'avoir changé | Il est fixé à la création. Remettez l'ancien, ou changez-le aussi dans PostgreSQL |
| Pas de certificat HTTPS | Le DNS doit déjà pointer vers la machine et le port 80 être joignable. `docker compose logs caddy` |
| Le lien du premier compte ne marche plus | Il change à chaque redémarrage : relisez les journaux |

## Pendant la partie

| Problème | Solution |
|---|---|
| Un joueur ne voit rien | Activez la **vision** de son personnage, et vérifiez qu'un de ses jetons est sur le niveau |
| Un joueur ne peut pas bouger | La campagne doit être **En cours**, et « Déplacer leurs jetons » activé |
| Un joueur ne peut pas modifier sa fiche | Activez **Éditer personnages** dans les paramètres |
| « Connexion perdue » en boucle | Votre proxy bloque les WebSockets sur `/api/hubs/` |
| Pas de son | Cliquer une fois dans la page, puis vérifier **Mes volumes** |
| Le micro est refusé | Il faut du HTTPS, ou `localhost` |
| La carte est lente | Baissez la **résolution** du brouillard, la météo, ou la taille de l'image. Vérifiez que l'accélération matérielle du navigateur est active |

## Envois refusés

| Message | Cause |
|---|---|
| « Plus assez d'espace » | La limite du compte est atteinte : supprimer des fichiers, ou augmenter la limite |
| « Le serveur n'a presque plus d'espace disque » | Il reste moins que `STORAGE_RESERVE_MB` sur le disque : libérez de la place |
| Erreur 413 sans message | Votre proxy limite la taille des envois |

## Mails

Rien n'arrive ? `docker compose logs api | grep -i mail`. Port 587 : `SMTP_USE_SSL=false`. Port 465 : `true`.

## Repartir de zéro

`docker compose down -v` efface **tout**, données comprises.
