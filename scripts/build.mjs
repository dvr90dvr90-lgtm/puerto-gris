// Prepara la carpeta dist/ con todo lo necesario para publicar el juego en una web estática
// (GitHub Pages, Netlify, Cloudflare Pages...). Sin servidor no hay IA: el juego funciona en modo clásico.
import { cp, rm, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(raiz, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(path.join(raiz, 'public'), dist, { recursive: true });
await cp(path.join(raiz, 'cases'), path.join(dist, 'cases'), { recursive: true });
// Sin servidor no existe /api: respondemos "sin IA" para que el juego no espere.
await mkdir(path.join(dist, 'api'), { recursive: true });
await writeFile(path.join(dist, 'api', 'estado'), JSON.stringify({ ia: false, modelo: null }));
await writeFile(path.join(dist, '.nojekyll'), '');

console.log('Listo: dist/ contiene el juego para publicar.');
