# Noctemyr documentation site: the VitePress build served by nginx.
# Built from the root of the repository (the rules pages come from frontend/src/game-systems):
#   docker build -f docs/Dockerfile .
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /src/docs
COPY docs/package.json docs/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY docs/ ./
COPY frontend/src/game-systems/ ../frontend/src/game-systems/
RUN npm run build

FROM nginx:1.29-alpine
COPY --from=build /src/docs/.vitepress/dist /usr/share/nginx/html
COPY docs/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
