// HTTP entry point: JSON API under /api, static files from web/.
// The same handler runs on `node server/index.js` locally and as the Vercel
// serverless function in api/index.js.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatch } from './api.js';
import { sameOrigin } from './auth.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(here, '..', 'web');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function json(res, status, body, setCookie) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...(setCookie ? { 'set-cookie': setCookie } : {}),
  });
  res.end(payload);
}

async function readBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error('body too large');
    chunks.push(chunk);
  }
  if (!chunks.length) return null;
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? '/index.html' : pathname;
  const file = path.join(WEB, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(WEB)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
      'cache-control': file.endsWith('index.html') ? 'no-cache' : 'public, max-age=300',
      'content-length': info.size,
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  } catch {
    const index = path.join(WEB, 'index.html');
    try {
      const info = await stat(index);
      res.writeHead(200, { 'content-type': TYPES['.html'], 'content-length': info.size });
      createReadStream(index).pipe(res);
    } catch {
      res.writeHead(404).end('Not found');
    }
  }
}

export async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (!url.pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end('Method not allowed');
      return;
    }
    return serveStatic(req, res, url.pathname);
  }

  if (req.method !== 'GET' && !sameOrigin(req)) {
    return json(res, 403, { error: 'Cross-site request refused.', code: 'csrf' });
  }

  let body = null;
  try {
    body = await readBody(req);
  } catch {
    return json(res, 413, { error: 'Request body is too large.', code: 'too_large' });
  }

  const query = Object.fromEntries(url.searchParams.entries());
  const result = await dispatch({ method: req.method, path: url.pathname, query, body, req, res });
  json(res, result.status, result.body, result.setCookie);
}
