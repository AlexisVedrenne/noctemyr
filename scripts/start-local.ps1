# Noctaris — stack Docker locale (Windows)
# Usage : .\scripts\start-local.ps1 [-Build] [-Down] [-Reset]

param(
    [switch]$Build,   # force rebuild des images
    [switch]$Down,    # arrête la stack
    [switch]$Reset    # arrête + supprime les volumes (reset DB)
)

if (-not (Test-Path ".env.local-docker")) {
    Copy-Item ".env.example" ".env.local-docker"
    Write-Host ".env.local-docker cree depuis .env.example (a remplir)." -ForegroundColor Yellow
}

$compose = "docker compose -f docker-compose.yml -f docker-compose.local.yml --env-file .env.local-docker"

if ($Reset) {
    Write-Host "Arret + suppression volumes (reset DB)..." -ForegroundColor Yellow
    Invoke-Expression "$compose down -v"
    exit 0
}

if ($Down) {
    Write-Host "Arret de la stack..." -ForegroundColor Yellow
    Invoke-Expression "$compose down"
    exit 0
}

if ($Build) {
    Write-Host "Build + demarrage..." -ForegroundColor Cyan
    Invoke-Expression "$compose up -d --build"
} else {
    Write-Host "Demarrage (sans rebuild)..." -ForegroundColor Cyan
    Invoke-Expression "$compose up -d"
}

if ($LASTEXITCODE -ne 0) {
    Write-Host "Erreur au demarrage." -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Stack locale demarree :" -ForegroundColor Green
Write-Host "  Frontend  -> http://localhost:3000"
Write-Host "  API       -> http://localhost:8080/api"
Write-Host "  Swagger   -> http://localhost:8080/swagger"
Write-Host "  DB        -> localhost:5432"
Write-Host ""
Write-Host "Bootstrap SuperAdmin (premier lancement uniquement) :"
Write-Host '  curl -X POST http://localhost:8080/api/auth/bootstrap -H "Content-Type: application/json" -d "{\"token\":\"bootstrap\",\"pseudo\":\"Admin\",\"password\":\"TonMotDePasse1!\",\"firstName\":\"Admin\",\"lastName\":\"Admin\"}"'
Write-Host ""
Write-Host "Logs : docker compose -f docker-compose.yml -f docker-compose.local.yml logs -f"
