/**
 * Regla única de alcohol y de mayoría de edad de la carta (2026-11-29).
 * La usan el navegador (main.js: menú y formulario de pedido) y la compilación
 * (scripts/carta-estatica.mjs, vía lib/carta-alcohol.ts), para que las dos digan lo mismo.
 *
 * Una bebida es alcohólica si el artículo trae "alcohol": true, o si es de una categoría de
 * bebidas y su id o su nombre nombra una bebida alcohólica. Sin confirmar 18 años o más
 * (mayoría de edad en República Dominicana) no se listan ni se pueden pedir.
 */
(function (raiz) {
    'use strict';
    var PALABRAS = /\b(cervezas?|sangr[ií]as?|presidente|corona|modelo|vinos?|ron|whiske?y|tequila|vodka|ginebra|gin|michelada|tragos?|c[oó]cteles?|licor(es)?|mojitos?|brugal|barcel[oó]|champ[aá]n|cuba libre|mamajuana|pi[ñn]a colada)\b/i;
    var CLAVE = 'antojos-mayor-18';
    var memoria = '';

    function esAlcohol(item) {
        if (!item) return false;
        if (item.alcohol === true) return true;
        if (item.alcohol === false) return false;
        if (!/bebida|bar|trago/i.test(String(item.categoria || ''))) return false;
        return PALABRAS.test(String(item.id || '').replace(/-/g, ' ') + ' ' + String(item.nombre || ''));
    }

    // 'si' = confirmó 18 o más; 'no' = dijo ser menor; '' = no ha respondido.
    function respuestaEdad() {
        try {
            return raiz.localStorage.getItem(CLAVE) || memoria;
        } catch (e) {
            return memoria;
        }
    }

    function responderEdad(mayor) {
        memoria = mayor ? 'si' : 'no';
        try {
            raiz.localStorage.setItem(CLAVE, memoria);
        } catch (e) { /* sin almacenamiento: vale para esta visita */ }
    }

    raiz.CartaAlcohol = {
        esAlcohol: esAlcohol,
        edadConfirmada: function () { return respuestaEdad() === 'si'; },
        dijoMenor: function () { return respuestaEdad() === 'no'; },
        responderEdad: responderEdad,
    };
})(typeof window !== 'undefined' ? window : globalThis);
