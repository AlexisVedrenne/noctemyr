# Noctemyr web image: the compiled app served by nginx, which also relays /api (REST, SignalR, media) to the API.
# One address for everything: the same image works on localhost, on a home network or behind a domain.
FROM --platform=$BUILDPLATFORM node:22 AS build
WORKDIR /app
# The whole project before installing: postinstall runs "quasar prepare", which reads its config, and installs src-pwa.
COPY . .
RUN npm ci --no-audit --no-fund
# Relative API address: the browser calls the same origin, nginx forwards it.
ARG API_BASE_URL=/api
RUN echo "API_BASE_URL=${API_BASE_URL}" > .env && npm run build

FROM nginx:1.29-alpine
COPY --from=build /app/dist/pwa /usr/share/nginx/html
# nginx's image turns templates into conf files at start (envsubst on NOCTEMYR_* variables only).
COPY nginx.conf /etc/nginx/templates/default.conf.template
ENV NOCTEMYR_API_UPSTREAM=api:8080 \
    NGINX_ENVSUBST_FILTER=NOCTEMYR_
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
