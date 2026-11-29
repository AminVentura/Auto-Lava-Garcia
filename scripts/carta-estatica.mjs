// Escribe la carta de data/menu_restaurante.json dentro de public/menu.html (entre <!-- carta:inicio --> y
// <!-- carta:fin -->), para que el menú esté en el HTML sin JavaScript. Corre en prebuild y en el workflow
// de Firebase; si no cambia nada, no toca el archivo.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { insertarCarta, renderCartaHtml } from '../lib/carta-estatica.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const menu = JSON.parse(await readFile(path.join(root, 'data', 'menu_restaurante.json'), 'utf8'));
const destino = path.join(root, 'public', 'menu.html');
const antes = await readFile(destino, 'utf8');
const despues = insertarCarta(antes, renderCartaHtml(menu));
if (despues !== antes) await writeFile(destino, despues);
console.log(`carta estática: ${despues === antes ? 'sin cambios' : 'menu.html actualizado'}`);
