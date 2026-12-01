import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const host = '127.0.0.1';
const port = Number(process.env.CELLY_PORT ?? 4173);
const root = await realpath(fileURLToPath(new URL('../dist/', import.meta.url)));
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.png': 'image/png'
};
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Cache-Control': 'no-cache'
};

function inside(path) {
  const fromRoot = relative(root, path);
  return fromRoot && fromRoot !== '..' && !fromRoot.startsWith(`..${sep}`) && !isAbsolute(fromRoot);
}

const server = createServer(async (request, response) => {
  const fail = (status) => response.writeHead(status, headers).end();
  if (request.headers.host !== `${host}:${port}`) return fail(403);
  if (request.method !== 'GET' && request.method !== 'HEAD') return fail(405);
  try {
    const urlPath = decodeURIComponent((request.url ?? '/').split('?')[0]);
    if (!urlPath.startsWith('/') || /[\\:]/.test(urlPath) || urlPath.includes('\0')) return fail(400);
    const candidate = resolve(root, `.${urlPath === '/' ? '/index.html' : urlPath}`);
    if (!inside(candidate)) return fail(403);
    const path = await realpath(candidate);
    if (!inside(path)) return fail(403);
    const file = await stat(path);
    if (!file.isFile()) return fail(404);
    response.writeHead(200, {
      ...headers,
      'Content-Type': mime[extname(path)] ?? 'application/octet-stream',
      'Content-Length': file.size,
      'X-Celly-Offline': '1'
    });
    if (request.method === 'HEAD') return response.end();
    const stream = createReadStream(path);
    stream.on('error', () => response.destroy());
    response.on('close', () => stream.destroy());
    stream.pipe(response);
  } catch (error) {
    if (error instanceof URIError) return fail(400);
    return fail(error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 404 : 500);
  }
});

server.on('error', (error) => {
  console.error(`Celly could not listen at http://${host}:${port}: ${error.message}`);
  process.exitCode = 1;
});
server.listen(port, host, () => {
  process.stdout.write(`Celly is available offline at http://${host}:${port}/\n`);
});