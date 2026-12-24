// Minimal static server for a built front (E2E_SPA_DIR), on the port of
// E2E_FRONT. Hash router: every route is index.html.
// /api goes to the test API, WebSockets included: one address for everything, like nginx in the Docker images.
import { createServer, request } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(process.env.E2E_SPA_DIR ?? '../../frontend/dist/spa');
const port = Number(new URL(process.env.E2E_FRONT ?? 'http://localhost:9100').port || 80);
const api = new URL(process.env.E2E_API ?? 'http://localhost:5099/api');
const toApi = (req) => ({ host: api.hostname, port: api.port, method: req.method, path: req.url, headers: req.headers });
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};

const server = createServer(async (req, res) => {
  if (req.url?.startsWith('/api/')) {
    const up = request(toApi(req), (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    up.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
    res.on('close', () => up.destroy());
    req.pipe(up);
    return;
  }
  const path = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)).replace(/^[/\\]+/, '');
  const file = join(root, path || 'index.html');
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    const body = await readFile(join(root, 'index.html'));
    res.writeHead(200, { 'Content-Type': types['.html'] }).end(body);
  }
});

server.on('upgrade', (req, socket, head) => {
  const up = request(toApi(req));
  up.on('upgrade', (r, upSocket, upHead) => {
    const headers = Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\n${headers}\r\n\r\n`);
    if (upHead.length) socket.write(upHead);
    if (head.length) upSocket.write(head);
    upSocket.pipe(socket).pipe(upSocket);
    upSocket.on('error', () => socket.destroy());
    socket.on('error', () => upSocket.destroy());
  });
  up.on('response', () => socket.destroy());
  up.on('error', () => socket.destroy());
  up.end();
});

server.listen(port, () => console.log(`serving ${root} on ${port}`));
