import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export type ArticuloCarta = { id?: string; categoria?: string; nombre?: string; alcohol?: boolean };
type ReglaAlcohol = { esAlcohol: (item: ArticuloCarta) => boolean };

// Carga public/js/carta-alcohol.js (el mismo archivo que usa el navegador) en un contexto aislado.
export function cartaAlcohol(): ReglaAlcohol {
  const archivo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'js', 'carta-alcohol.js');
  const contexto: { window: Record<string, unknown> } = { window: {} };
  vm.runInNewContext(readFileSync(archivo, 'utf8'), contexto);
  return contexto.window.CartaAlcohol as ReglaAlcohol;
}
