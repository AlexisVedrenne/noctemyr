# Put it online

To play over the internet, you need a domain name and HTTPS. Noctemyr takes care of the certificate.

## With a domain name

1. A domain or sub-domain, for example `jdr.example.org`, with a DNS **A** record to the public IP address of the machine.
2. Ports **80** and **443** open: port forwarding on a home router, firewall on a VPS.
3. A `.env` file next to `docker-compose.yml`:

   ```ini
   DOMAIN=jdr.example.org
   COMPOSE_PROFILES=https
   POSTGRES_PASSWORD=a-long-random-password
   NOCTEMYR_BIND=127.0.0.1
   ```

4. `docker compose up -d`.

Caddy gets the Let's Encrypt certificate within a minute, then renews it by itself. `NOCTEMYR_BIND=127.0.0.1` closes port 8080 to the outside.

::: warning The database password
It is read **when the database is created**: set it before the very first start. With `DOMAIN` and no password, the server refuses to start.
:::

## Behind your own proxy

If you already run Traefik, Nginx Proxy Manager or Caddy:

- leave `COMPOSE_PROFILES` empty;
- set `NOCTEMYR_BIND=127.0.0.1`, or use a shared Docker network;
- point the proxy to the **web** container, port 80 (or `localhost:8080`);
- let **WebSockets** through on `/api/hubs/`;
- set `DOMAIN` or `PUBLIC_URL`, for the links.

If your proxy limits the size of uploads, raise it to 200 MB at least, for the maps.

## Which machine?

For one table, a small VPS is enough: the server passes messages along, and the map is drawn in the players' browsers. What matters most is the **disk**, for your images. See [the space of the accounts](/host/administration#the-space-of-the-accounts).
