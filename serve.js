// Minimal static file server for local play:
//   `bun serve.js`        serves this folder on http://127.0.0.1:4173 (this computer only)
//   `bun serve.js --lan`  also lets a phone on the same Wi-Fi open the game (prints the address)
import os from 'node:os';

const root = import.meta.dir;
const port = Number(process.env.GAME_PORT || 4173);
const lan = process.argv.includes('--lan') || process.env.GAME_HOST === '0.0.0.0';
const hostname = process.env.GAME_HOST || (lan ? '0.0.0.0' : '127.0.0.1');

const server = Bun.serve({
  port,
  hostname,
  async fetch(req) {
    const url = new URL(req.url);
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    if (path.includes('..')) return new Response('Bad request', { status: 400 });
    const file = Bun.file(root + path);
    if (!(await file.exists())) return new Response('Not found', { status: 404 });
    return new Response(file, { headers: { 'Cache-Control': 'no-store' } });
  },
});

console.log(`PID=${process.pid} listening on http://${hostname}:${server.port}`);
if (lan) {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) console.log(`On your phone (same Wi-Fi): http://${net.address}:${server.port}`);
    }
  }
}
