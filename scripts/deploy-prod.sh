#!/bin/bash
# Noctaris — déploiement production VPS Debian
# Usage : bash scripts/deploy-prod.sh [--install-docker] [--bootstrap]
#   --bootstrap : affiche le lien de la page « Premier lancement » (création du compte administrateur)

set -e

INSTALL_DOCKER=false
DO_BOOTSTRAP=false

for arg in "$@"; do
    case $arg in
        --install-docker) INSTALL_DOCKER=true ;;
        --bootstrap)      DO_BOOTSTRAP=true ;;
    esac
done

# --- Couleurs ---
GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log()  { echo -e "${CYAN}[noctaris]${NC} $1"; }
ok()   { echo -e "${GREEN}[OK]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
err()  { echo -e "${RED}[ERR]${NC} $1"; exit 1; }

# --- 1. Installer Docker (optionnel) ---
if [ "$INSTALL_DOCKER" = true ]; then
    log "Installation Docker..."
    curl -fsSL https://get.docker.com | sh
    systemctl enable docker
    systemctl start docker
    ok "Docker installé"
fi

# --- 2. Vérifier Docker ---
if ! command -v docker &> /dev/null; then
    err "Docker non trouvé. Lance : bash deploy-prod.sh --install-docker"
fi

# --- 3. Vérifier .env ---
if [ ! -f ".env" ]; then
    warn ".env absent. Création depuis .env.example..."
    cp .env.example .env
    err ".env créé. Remplis les valeurs puis relance le script."
fi

# Vérifier les variables critiques
for var in DOMAIN POSTGRES_PASSWORD JWT_KEY ACME_EMAIL; do
    val=$(grep "^${var}=" .env | cut -d '=' -f2-)
    if [ -z "$val" ] || [[ "$val" == *"changeme"* ]]; then
        err "Variable $var manquante ou non configurée dans .env"
    fi
done
ok ".env valide"

# --- 4. Préparer volume Traefik ---
if [ ! -f "traefik/letsencrypt/acme.json" ]; then
    log "Création volume Traefik Let's Encrypt..."
    mkdir -p traefik/letsencrypt
    touch traefik/letsencrypt/acme.json
    chmod 600 traefik/letsencrypt/acme.json
    ok "Volume Traefik prêt"
else
    # S'assurer que les permissions sont correctes
    chmod 600 traefik/letsencrypt/acme.json
fi

# --- 5. Vérifier DNS ---
DOMAIN=$(grep "^DOMAIN=" .env | cut -d '=' -f2-)
log "Vérification DNS pour $DOMAIN..."

IP_FRONT=$(dig +short "$DOMAIN" 2>/dev/null | tail -1)
IP_API=$(dig +short "api.$DOMAIN" 2>/dev/null | tail -1)

if [ -z "$IP_FRONT" ]; then
    warn "$DOMAIN ne résout pas encore. Le certificat Let's Encrypt échouera."
    warn "Configure le DNS OVH et attends la propagation avant de continuer."
else
    ok "$DOMAIN -> $IP_FRONT"
fi

if [ -z "$IP_API" ]; then
    warn "api.$DOMAIN ne résout pas encore."
else
    ok "api.$DOMAIN -> $IP_API"
fi

# --- 6. Down + Build + démarrage ---
log "Arrêt des services app (Postgres conservé)..."
docker compose stop api frontend 2>/dev/null || true
log "Build et démarrage de la stack prod..."
docker compose up -d --build
ok "Stack démarrée"

# --- 7. Attendre l'API ---
log "Attente démarrage API (migrations EF Core incluses)..."
ELAPSED=0
while ! docker compose ps api | grep -q "running"; do
    if [ $ELAPSED -ge 60 ]; then
        warn "Container API toujours pas running après 60s. Vérifie : docker compose logs api"
        break
    fi
    sleep 5
    ELAPSED=$((ELAPSED+5))
done
docker compose ps api | grep -q "running" && ok "API prête"

# --- 8. Premier lancement (optionnel) : lien de création du compte administrateur ---
if [ "$DO_BOOTSTRAP" = true ]; then
    NEEDED=$(curl -s "http://localhost:8080/api/auth/bootstrap/status" | grep -o '"needed":true' || true)
    if [ -z "$NEEDED" ]; then
        warn "Premier lancement déjà fait : un compte administrateur existe."
    else
        LINK=$(docker compose logs api 2>/dev/null | grep -o 'https\?://[^ ]*/setup?token=[^ ]*' | tail -1)
        if [ -n "$LINK" ]; then
            ok "Créez le compte administrateur ici (lien à usage unique) : $LINK"
        else
            ok "Créez le compte administrateur sur https://${DOMAIN}/#/setup avec le jeton BOOTSTRAP_TOKEN du .env."
        fi
    fi
fi

# --- 9. Nettoyage images Docker ---
log "Nettoyage images et cache Docker..."
docker image prune -a -f
docker builder prune -a -f
ok "Nettoyage terminé"

# --- Résumé ---
echo ""
echo -e "${GREEN}=== Déploiement terminé ===${NC}"
echo ""
echo "  Frontend  -> https://$DOMAIN"
echo "  API       -> https://api.$DOMAIN"
echo ""
echo "Commandes utiles :"
echo "  docker compose logs -f          # logs en direct"
echo "  docker compose ps               # statut services"
echo "  docker compose restart api      # redémarrer l'API"
echo "  git pull && docker compose up -d --build   # mise à jour"
