import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join } from 'node:path';
import type { Plugin } from 'vite';

const names = (folder: string): string[] => existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).filter(f => f.isFile() && !/\.(txt|json)$/i.test(f.name)).map(f => f.name) : [];

const TYPES: Record<string, string> = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.glb': 'model/gltf-binary' };
/** Vite's own file server does not find names with "&", "#" or "+". Sends the part that is asked for. */
function send(file: string, request: IncomingMessage, response: ServerResponse): void {
  const { size } = statSync(file), [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '') ?? [], first = Number(from ?? 0), last = Math.min(to ? Number(to) : size - 1, size - 1);
  response.setHeader('Accept-Ranges', 'bytes'); response.setHeader('Content-Type', TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream');
  if (from !== undefined) {
    if (first > last) { response.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(); return; }
    response.statusCode = 206; response.setHeader('Content-Range', `bytes ${first}-${last}/${size}`);
  }
  response.setHeader('Content-Length', size ? last - first + 1 : 0);
  if (!size || request.method === 'HEAD') { response.end(); return; }
  const stream = createReadStream(file, { start: first, end: last });
  stream.on('error', () => response.destroy()); response.on('close', () => stream.destroy());
  stream.pipe(response);
}

/** Tells the game what lies in a folder of `public`, as `<folder>/list.json`: a browser cannot look into a folder by itself. Read anew for every question, so a file dropped in is there at once. */
export function openFolder(folder: string): Plugin {
  let base = '/', from = '', built = '';
  const answer = (place: () => string) => (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const path = request.url?.split('?')[0] ?? '', start = `${base}${folder}/`;
    if (!path.startsWith(start)) { next(); return; }
    let name = '';
    try { name = decodeURIComponent(path.slice(start.length)); } catch { /* not a name */ }
    if (name === 'list.json') {
      response.setHeader('Content-Type', 'application/json; charset=utf-8'); response.setHeader('Cache-Control', 'no-store');
      response.end(JSON.stringify(names(place())));
    } else if (names(place()).includes(name)) send(join(place(), name), request, response);
    else { response.statusCode = 404; response.end(); }
  };
  return {
    name: `open-folder-${folder}`,
    configResolved(c) { base = c.base; from = join(c.publicDir, folder); built = join(c.root, c.build.outDir, folder); },
    configureServer(server) { server.middlewares.use(answer(() => from)); },
    configurePreviewServer(server) { server.middlewares.use(answer(() => built)); },
    generateBundle() { this.emitFile({ type: 'asset', fileName: `${folder}/list.json`, source: JSON.stringify(names(from)) }); },
  };
}
