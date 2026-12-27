# Security policy

## Reporting a vulnerability

**Do not open a public issue for a security problem.**

Report it privately through GitHub: **Security** tab of the repository → **Report a vulnerability** (private vulnerability reporting).

Please include:
- what an attacker can do (read another campaign's data, take over an account, run code…);
- the steps to reproduce, and the version or commit;
- any proof of concept, logs or screenshots.

You will get an answer within 7 days. Once the problem is confirmed, a fix is prepared and released, then the advisory is published with credit to you, unless you prefer to stay anonymous.

## Supported versions

Until the first stable release, only the latest commit of the default branch receives security fixes. A version table will be added with the first release.

## Scope

In scope: the Noctemyr backend, frontend, SignalR hub and the provided Docker configuration.

Out of scope: vulnerabilities of a specific self-hosted instance caused by its own configuration (weak secrets, exposed database, missing HTTPS), and denial of service by sheer volume.

## Hardening tips for self-hosters

- Use a long random value for `POSTGRES_PASSWORD`; never reuse the example. Leave `JWT_KEY` empty: the server draws its own key at the first start.
- Serve Noctemyr over HTTPS only (built in: set `DOMAIN` and `COMPOSE_PROFILES=https`, see the [guide](https://noctemyr.com/host/online)).
- Create the administrator account on the First run page right after the first start. It needs the first-run token from the API logs (or `BOOTSTRAP_TOKEN`); if you set `BOOTSTRAP_TOKEN`, use a long random value.
- Keep the database and Redis off the public network.
- Update regularly.
