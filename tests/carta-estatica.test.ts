import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cartaAlcohol } from '../lib/carta-alcohol';
import { insertarCarta, renderCartaHtml } from '../lib/carta-estatica';

const menu = JSON.parse(readFileSync('data/menu_restaurante.json', 'utf8'));

describe('regla de alcohol', () => {
  const { esAlcohol } = cartaAlcohol();

  it('marca cerveza, marcas de cerveza y sangría; no los refrescos ni la comida', () => {
    const si = menu.articulos.filter(esAlcohol).map((a: { id: string }) => a.id).sort();
    expect(si).toEqual([
      'cerveza', 'cerveza-corona', 'cerveza-modelo', 'cerveza-presidente', 'cerveza-presidente-light', 'sangria',
    ]);
  });

  it('respeta la marca explícita del artículo', () => {
    expect(esAlcohol({ id: 'x', categoria: 'Bebidas', nombre: 'Agua', alcohol: true })).toBe(true);
    expect(esAlcohol({ id: 'pollo-al-vino', categoria: 'Antojos (Platos principales)', nombre: 'Pollo al vino' })).toBe(false);
  });
});

describe('carta estática de menu.html', () => {
  const html = renderCartaHtml(menu);

  it('lleva en el HTML los platos sin alcohol con su precio o «Consultar en caja»', () => {
    expect(html).toContain('<h3>Picaderas</h3>');
    expect(html).toContain('<span>Empanadas</span>');
    expect(html).toContain('<span>Mofongo</span>');
    expect(html).toMatch(/Consultar en caja/);
  });

  it('no nombra ninguna bebida alcohólica y pone el control de edad', () => {
    for (const nombre of ['Corona', 'Modelo', 'Presidente', 'Sangría', '>Cerveza<']) expect(html).not.toContain(nombre);
    expect(html).toContain('data-gate-18');
    expect(html).toContain('data-edad="si"');
  });

  it('no inventa precios: solo RD$ donde el dato lo trae y la etiqueta no lo tapa', () => {
    const conPrecio = menu.articulos.filter((a: { precio_centavos?: number; etiqueta?: string }) => a.precio_centavos && !a.etiqueta);
    expect((html.match(/RD\$/g) || []).length).toBe(conPrecio.length);
  });

  it('se inserta entre los marcadores y es idempotente', () => {
    const pagina = '<div class="menu-grid"><!-- carta:inicio -->viejo<!-- carta:fin --></div>';
    const una = insertarCarta(pagina, html);
    expect(una).not.toContain('viejo');
    expect(insertarCarta(una, html)).toBe(una);
    expect(() => insertarCarta('<div></div>', html)).toThrow();
  });
});
