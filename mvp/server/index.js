import http from 'node:http';
import { handle } from './app.js';
import { config } from '../config.js';
import { getDb } from './db.js';

await getDb(); // fail fast if the database cannot start

const server = http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error('request failed', err);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'Something went wrong on our side.' }));
  });
});

server.listen(config.port, () => {
  console.log(`SportSphere running on http://localhost:${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
