# Keeps tables ready on a demo instance (docker-compose.demo.yml). No dependency: plain Node.
FROM node:24-alpine
WORKDIR /demo
COPY keeper.mjs table.mjs seed.mjs layout.mjs texts.mjs CREDITS.md ./
COPY images/ images/
USER node
CMD ["node", "keeper.mjs"]
