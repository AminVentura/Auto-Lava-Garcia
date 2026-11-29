// Carta en el HTML de menu.html (2026-11-29): Google lee los platos sin depender de JavaScript.
// Sale de data/menu_restaurante.json con las mismas reglas de precio (menuItemsByCategory) y de
// alcohol (public/js/carta-alcohol.js) que la web. Las bebidas alcohólicas no se nombran aquí:
// en su lugar va el control de 18 años; main.js las muestra solo a quien lo confirma.
import { cartaAlcohol, type ArticuloCarta } from './carta-alcohol.ts';
import { menuItemsByCategory, type StaticMenuItem } from './static-data.ts';

const INICIO = '<!-- carta:inicio -->';
const FIN = '<!-- carta:fin -->';

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

function fechaCarta(iso: string | undefined): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Santo_Domingo' });
}

export const BLOQUE_EDAD =
  '<div class="menu-category gate-18" data-gate-18>' +
  '<h3>Bebidas alcohólicas</h3>' +
  '<p>Solo para mayores de 18 años, conforme a la ley dominicana. Para ver la lista y pedirlas, confirme su edad.</p>' +
  '<p class="gate-18__acciones">' +
  '<button type="button" class="btn btn-secondary" data-edad="si">Tengo 18 años o más</button> ' +
  '<button type="button" class="btn btn-secondary" data-edad="no">Soy menor de 18</button>' +
  '</p></div>';

export function renderCartaHtml(menu: { updated_at?: string; articulos: (StaticMenuItem & ArticuloCarta)[] }): string {
  const { esAlcohol } = cartaAlcohol();
  const grupos = menuItemsByCategory(menu.articulos.filter((a) => !esAlcohol(a)));
  const fecha = fechaCarta(menu.updated_at);
  const nota = fecha
    ? `<p class="menu-carta-nota">Carta del local actualizada el ${esc(fecha)}. Donde dice «Consultar en caja», el precio se confirma al pedir.</p>`
    : '';
  const categorias = grupos.map((g) =>
    `<div class="menu-category"><h3>${esc(g.category)}</h3><ul>` +
    g.items.map((i) => `<li class="menu-plato"><span>${esc(i.name)}</span><span class="menu-price-dynamic"> · ${esc(i.priceText)}</span></li>`).join('') +
    '</ul></div>');
  return nota + categorias.join('') + BLOQUE_EDAD;
}

export function insertarCarta(pagina: string, carta: string): string {
  const a = pagina.indexOf(INICIO);
  const b = pagina.indexOf(FIN);
  if (a < 0 || b < a) throw new Error('menu.html no tiene los marcadores carta:inicio y carta:fin');
  return pagina.slice(0, a + INICIO.length) + carta + pagina.slice(b);
}
