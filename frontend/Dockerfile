FROM node:22 AS build
WORKDIR /app

COPY . .
RUN npm install

ARG API_BASE_URL
RUN echo "API_BASE_URL=${API_BASE_URL}" > .env

RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist/pwa /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
