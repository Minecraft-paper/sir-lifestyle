import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {securityHeaders} from '../dist/security-headers.js';

const config=JSON.parse(await fs.readFile(new URL('../dist/public-config.json',import.meta.url),'utf8'));
const headers=securityHeaders(config.supabaseUrl);

const root = path.resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const port = Number(process.env.PORT || 4173);
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};

export const createPreviewServer = () => http.createServer(async (request,response) => {
  for(const [name,value] of Object.entries(headers))response.setHeader(name,value);
  try {
    const pathname = decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    if (pathname === '/_local/merchant-test') {
      const host = new URL('http://' + request.headers.host).hostname;
      const isLocal = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress);
      const enabled = request.method === 'GET' && localHosts.has(host) && isLocal;
      response.writeHead(enabled ? 204 : 404, { 'Cache-Control': 'no-store' }).end();
      return;
    }
    let target = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if(target!==root && !target.startsWith(root+path.sep)) {response.writeHead(404).end('Not found');return;}
    if((await fs.stat(target)).isDirectory()) target = path.join(target,'index.html');
    const content = await fs.readFile(target);
    const cache = ['.ttf','.woff2'].includes(path.extname(target)) ? 'public, max-age=31536000, immutable' : 'no-store';
    response.writeHead(200,{'Content-Type':types[path.extname(target)] || 'application/octet-stream','Cache-Control':cache}).end(content);
  } catch {response.writeHead(404).end('Not found');}
});

if(process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createPreviewServer().listen(port,'127.0.0.1',() => console.log(`Local: http://127.0.0.1:${port}`));
}
