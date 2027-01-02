// Shows the site on this PC: node scripts/serve.mjs
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname, join, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const site = fileURLToPath(new URL('../site', import.meta.url));
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg'};

/** Starts the server, on a free port unless one is given. */
export function serve(port = 0) {
  const server = createServer(async (request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const file = join(site, path.endsWith('/') ? `${path}index.html` : path);
      if (!file.startsWith(site + sep)) throw new Error('outside the site');
      const content = await readFile(file);
      response.writeHead(200, {'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store'}).end(content);
    } catch {
      response.writeHead(404).end('not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject).listen(port, '127.0.0.1', () => resolve({url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.close(); server.closeAllConnections(); }}));
  });
}

if (import.meta.main) console.log(`The site: ${(await serve(Number(process.env.PORT ?? 4173))).url}  (Ctrl+C stops it)`);
