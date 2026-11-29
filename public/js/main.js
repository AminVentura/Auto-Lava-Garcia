/**
 * Auto Lava Garcia & Antojos Bar Lounge - Main JS
 */

document.addEventListener('bs:consent', (ev) => {
    if (ev.detail && ev.detail.ads) initAdSenseSlots();
});

document.addEventListener('DOMContentLoaded', () => {
    initMobileNav();
    initScrollEffects();
    initExpandDetailsLabels();
    initReservarForm();
    initPedidoForm();
    initFooterLastUpdated();
    initGalleryLightbox();
    if (window.bsConsent && window.bsConsent.get() && window.bsConsent.get().ads) initAdSenseSlots();
    initDynamicOffers();
    initDynamicMenu();
    initDynamicWashServices();
});

const GITHUB_DATA_BASE = 'https://raw.githubusercontent.com/AminVentura/Auto-Lava-Garcia/main';

/** Texto del summary en bloques <details> de información del local */
function initExpandDetailsLabels() {
    const expandLabel = 'Ampliar texto';
    const collapseLabel = 'Contraer texto';

    document.querySelectorAll('.info-expand-details').forEach((det) => {
        const label = det.querySelector('.info-expand-summary__text');
        if (!label) return;

        const sync = () => {
            label.textContent = det.open ? collapseLabel : expandLabel;
        };

        det.addEventListener('toggle', sync);
        sync();
    });
}

/**
 * AdSense: sin huecos vacíos. Solo se muestra el bloque cuando hay slot numérico real
 * y el anuncio se renderiza (iframe). Placeholder XXXXXXXX = sin push ni espacio.
 */
function initAdSenseSlots() {
    document.querySelectorAll('.ad-container').forEach((container) => {
        const ins = container.querySelector('ins.adsbygoogle');
        if (!ins) return;

        const slot = (ins.getAttribute('data-ad-slot') || '').trim();
        const slotOk = /^\d+$/.test(slot);

        if (!slotOk) {
            container.classList.add('ad-container--inactive');
            return;
        }

        if (container.getAttribute('data-ads-pushed') === '1') return;
        container.setAttribute('data-ads-pushed', '1');
        container.classList.add('ad-container--pending');

        const reveal = () => {
            container.classList.remove('ad-container--pending');
            container.classList.add('ad-container--visible');
        };

        try {
            (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch {
            container.classList.remove('ad-container--pending');
            container.classList.add('ad-container--inactive');
            return;
        }

        const hasRenderedAd = () =>
            Boolean(ins.querySelector('iframe')) || ins.offsetHeight > 24;

        if (hasRenderedAd()) {
            reveal();
            return;
        }

        const mo = new MutationObserver(() => {
            if (hasRenderedAd()) {
                reveal();
                mo.disconnect();
            }
        });
        mo.observe(ins, { childList: true, subtree: true });

        const t = window.setInterval(() => {
            if (hasRenderedAd()) {
                reveal();
                window.clearInterval(t);
                mo.disconnect();
            }
        }, 400);

        window.setTimeout(() => {
            window.clearInterval(t);
            mo.disconnect();
            if (!hasRenderedAd()) {
                container.classList.remove('ad-container--pending');
                container.classList.add('ad-container--inactive');
            }
        }, 20000);
    });
}

function dataSourceCandidates(url) {
    if (!url.startsWith('/data/')) return [url];
    return [
        GITHUB_DATA_BASE + url + '?v=' + Date.now(),
        url
    ];
}

async function backfillOfferImages(remoteData, localUrl) {
    const offers = Array.isArray(remoteData?.ofertas) ? remoteData.ofertas : [];
    const hasMissingImages = offers.some((offer) => !String(offer.imagen_base64 || '').trim());
    if (!hasMissingImages) return remoteData;

    try {
        const response = await fetch(localUrl, {
            cache: 'no-store',
            headers: { 'accept': 'application/json' }
        });
        if (!response.ok) return remoteData;
        const localData = await response.json();
        const localImages = new Map(
            (localData.ofertas || [])
                .filter((offer) => offer.id && String(offer.imagen_base64 || '').trim())
                .map((offer) => [offer.id, offer.imagen_base64])
        );

        return {
            ...remoteData,
            ofertas: offers.map((offer) => ({
                ...offer,
                imagen_base64: String(offer.imagen_base64 || '').trim() || localImages.get(offer.id) || ''
            }))
        };
    } catch {
        return remoteData;
    }
}

function hasSuspiciousPesoPrice(item) {
    return ['precio_centavos', 'precio_min_centavos', 'precio_max_centavos'].some((key) => (
        typeof item?.[key] === 'number' && item[key] > 0 && item[key] < 1000
    ));
}

async function backfillStaticPrices(remoteData, localUrl, collectionKey) {
    const remoteItems = Array.isArray(remoteData?.[collectionKey]) ? remoteData[collectionKey] : [];
    if (!remoteItems.some(hasSuspiciousPesoPrice)) return remoteData;

    try {
        const response = await fetch(localUrl, {
            cache: 'no-store',
            headers: { 'accept': 'application/json' }
        });
        if (!response.ok) return remoteData;
        const localData = await response.json();
        const localById = new Map((localData[collectionKey] || []).map((item) => [item.id, item]));
        const priceKeys = ['precio_centavos', 'precio_min_centavos', 'precio_max_centavos'];

        return {
            ...remoteData,
            [collectionKey]: remoteItems.map((item) => {
                const localItem = localById.get(item.id);
                if (!localItem) return item;
                const nextItem = { ...item };
                priceKeys.forEach((key) => {
                    if (
                        typeof item[key] === 'number' &&
                        item[key] > 0 &&
                        item[key] < 1000 &&
                        Number.isInteger(localItem[key]) &&
                        localItem[key] >= 1000
                    ) {
                        nextItem[key] = localItem[key];
                    }
                });
                return nextItem;
            })
        };
    } catch {
        return remoteData;
    }
}

async function fetchJson(url) {
    let lastError;
    for (const candidate of dataSourceCandidates(url)) {
        try {
            const response = await fetch(candidate, {
                cache: 'no-store',
                headers: { 'accept': 'application/json' }
            });
            if (!response.ok) throw new Error('No se pudo cargar ' + candidate);
            const data = await response.json();
            if (url === '/data/ofertas.json' && candidate !== url) {
                return backfillOfferImages(data, url);
            }
            if (url === '/data/lavado_precios.json' && candidate !== url) {
                return backfillStaticPrices(data, url, 'servicios');
            }
            if (url === '/data/menu_restaurante.json' && candidate !== url) {
                return backfillStaticPrices(data, url, 'articulos');
            }
            return data;
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError || new Error('No se pudo cargar ' + url);
}

function formatOfferDate(value) {
    const isoValue = /^\d{2}\/\d{2}\/\d{4}$/.test(value) ? rdDateToIso(value) : value;
    return new Date(isoValue + 'T12:00:00').toLocaleDateString('es-DO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[char]);
}

function rdDateToIso(value) {
    const match = String(value || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) return '';
    return match[3] + '-' + match[2] + '-' + match[1];
}

function parseRdDate(value, endOfDay) {
    const iso = rdDateToIso(value);
    if (!iso) return null;
    return new Date(iso + (endOfDay ? 'T23:59:59' : 'T00:00:00'));
}

function isStaticOfferActive(offer, now = new Date()) {
    if (!offer.publicada) return false;
    const start = parseRdDate(offer.fecha_inicio, false);
    const end = parseRdDate(offer.fecha_fin, true);
    if (!start || !end) return false;
    return start <= now && now <= end;
}

function formatMenuPrice(item) {
    // La etiqueta (p. ej. «Consultar en caja») manda sobre el precio, igual que en lib/static-data.ts.
    if (item.etiqueta) return item.etiqueta;
    if (Number.isInteger(item.precio_centavos) && item.precio_centavos > 0) {
        const pesos = item.precio_centavos / 100;
        return 'RD$' + pesos.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return 'Consultar en caja';
}

function fotoDePlato(item) {
    const foto = String(item.foto || '').trim();
    return /^https:\/\/antojosbarlounge\.com\/menu-fotos\/[a-z0-9-]{2,40}\.webp$/.test(foto) ? foto : '';
}

const mesaLineas = new Map();

function pintarMesa() {
    const lista = document.getElementById('mesa-lineas');
    const aviso = document.getElementById('mesa-aviso');
    if (!lista) return;
    const filas = [...mesaLineas.entries()];
    lista.textContent = filas.length
        ? filas.map(([id, fila]) => `${fila.qty} × ${fila.nombre}`).join(' · ')
        : 'Todavía no hay platos en la mesa.';
    if (aviso) aviso.textContent = '';
}

// Regla de alcohol y de 18 años: public/js/carta-alcohol.js (se carga antes que este archivo).
// Si faltara, se trata toda bebida como alcohólica y nadie confirma edad: falla cerrado.
const REGLA_ALCOHOL = window.CartaAlcohol || {
    esAlcohol: (item) => /bebida/i.test(String(item?.categoria || '')),
    edadConfirmada: () => false,
    dijoMenor: () => false,
    responderEdad: () => {},
};

function agregarAMesa(item) {
    if (item.alcohol && !REGLA_ALCOHOL.edadConfirmada()) {
        const aviso = document.getElementById('mesa-aviso');
        if (aviso) aviso.textContent = 'Las bebidas alcohólicas solo se pueden pedir si confirmas que tienes 18 años o más.';
        return;
    }
    const previa = mesaLineas.get(item.id);
    const qty = Math.min(99, (previa?.qty || 0) + 1);
    mesaLineas.set(item.id, { nombre: item.nombre, qty, alcohol: Boolean(item.alcohol) });
    pintarMesa();
}

function verFotoPlato(nombre, foto) {
    let capa = document.getElementById('foto-plato');
    if (!capa) {
        capa = document.createElement('div');
        capa.id = 'foto-plato';
        capa.className = 'foto-plato';
        capa.hidden = true;
        capa.setAttribute('role', 'dialog');
        capa.setAttribute('aria-modal', 'true');
        capa.innerHTML = '<button type="button" class="foto-plato__cerrar">Cerrar</button><figure><img alt=""><figcaption></figcaption></figure>';
        capa.addEventListener('click', (event) => {
            if (event.target === capa || event.target.classList.contains('foto-plato__cerrar')) capa.hidden = true;
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') capa.hidden = true;
        });
        capa.querySelector('img').addEventListener('error', () => {
            const fig = capa.querySelector('figcaption');
            if (fig) fig.textContent = 'La foto todavía se está publicando. Prueba en unos minutos.';
        });
        document.body.appendChild(capa);
    }
    if (!foto) return;
    const img = capa.querySelector('img');
    const caption = capa.querySelector('figcaption');
    img.src = foto;
    img.alt = 'Foto de ' + nombre;
    caption.textContent = nombre;
    capa.hidden = false;
    const cerrar = capa.querySelector('.foto-plato__cerrar');
    if (cerrar) cerrar.focus();
}

async function enviarMesa(event) {
    event.preventDefault();
    const aviso = document.getElementById('mesa-aviso');
    const form = event.currentTarget;
    const mesa = String(form.mesa.value || '').trim();
    const nombre = String(form.nombre.value || '').trim();
    const telefono = String(form.telefono.value || '').trim();
    if (!mesaLineas.size) {
        aviso.textContent = 'Agrega al menos un plato.';
        return;
    }
    if (!form.terminos.checked || !form.privacidad.checked) {
        aviso.textContent = 'Marca Términos y Privacidad para enviar el pedido.';
        return;
    }
    if (!REGLA_ALCOHOL.edadConfirmada() && [...mesaLineas.values()].some((fila) => fila.alcohol)) {
        for (const [id, fila] of [...mesaLineas.entries()]) if (fila.alcohol) mesaLineas.delete(id);
        pintarMesa();
        aviso.textContent = 'Quitamos las bebidas alcohólicas: solo se piden si confirmas que tienes 18 años o más.';
        return;
    }
    aviso.textContent = 'Enviando a la cocina…';
    const items = [...mesaLineas.entries()].map(([id, fila]) => ({ id, qty: fila.qty }));
    try {
        const res = await fetch('https://antojosreserva.antojosbarlounge.com/api/pedido', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                kind: 'comida',
                clientName: nombre,
                clientPhone: telefono,
                tableNumber: mesa,
                items,
                aceptaTerminos: true,
                aceptaPrivacidad: true,
                notes: 'Pedido de la mesa desde el menú digital.',
            }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            aviso.textContent = data.mensaje || (res.status === 429 && typeof data.error === 'string' ? data.error : '') || 'No se envió. Revisa el número de mesa y el teléfono, o usa WhatsApp.';
            return;
        }
        mesaLineas.clear();
        pintarMesa();
        form.reset();
        aviso.textContent = 'Pedido ' + (data.reserva?.id || '') + ' en la pantalla de cocina. Se cobra en caja.';
    } catch {
        aviso.textContent = 'No hay conexión. El pedido no salió.';
    }
}

function formatStaticPrice(service) {
    if (service.etiqueta) return service.etiqueta;
    const centsToPesos = (cents) => {
        const pesos = Number(cents || 0) / 100;
        return pesos.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    if (Number.isInteger(service.precio_centavos)) return 'RD$' + centsToPesos(service.precio_centavos);
    if (Number.isInteger(service.precio_min_centavos) && Number.isInteger(service.precio_max_centavos)) {
        return 'RD$' + centsToPesos(service.precio_min_centavos) + '-' + centsToPesos(service.precio_max_centavos);
    }
    if (Number.isInteger(service.precio_min_centavos)) return 'RD$' + centsToPesos(service.precio_min_centavos) + '+';
    return 'Consultar en oficina';
}

async function initDynamicOffers() {
    const grids = document.querySelectorAll('[data-offers-grid]');
    if (grids.length === 0) return;
    const render = (html) => grids.forEach((grid) => { grid.innerHTML = html; });

    try {
        const data = await fetchJson('/data/ofertas.json');
        const offers = (data.ofertas || [])
            .filter((offer) => isStaticOfferActive(offer))
            .sort((a, b) => (a.orden || 0) - (b.orden || 0) || String(a.titulo || '').localeCompare(String(b.titulo || ''), 'es'));
        if (offers.length === 0) {
            render('<p class="ofertas-antojos__empty">Hoy no hay ofertas de comida con fecha publicadas. El plato del día se pregunta en caja.</p>');
            return;
        }

        render(offers.map((offer) => {
            const title = escapeHtml(offer.titulo);
            const description = escapeHtml(offer.descripcion || '');
            const image = String(offer.imagen_base64 || '').trim();
            const message = encodeURIComponent('Hola, quiero ordenar o preguntar por esta oferta: ' + offer.titulo + '\nhttps://antojosbarlounge.com/#ofertas-antojos');
            return (
                '<article class="oferta-card">' +
                    (image
                        ? '<img src="' + image + '" alt="' + title + '" loading="lazy" decoding="async">'
                        : '<div class="oferta-card__image-placeholder" aria-hidden="true">Antojos</div>') +
                    '<div class="oferta-card__body">' +
                        '<span class="oferta-card__badge">Oferta por tiempo limitado</span>' +
                        '<h4 class="oferta-card__title">' + title + '</h4>' +
                        '<p class="oferta-card__description">' + description + '</p>' +
                        '<p class="oferta-card__date">Disponible hasta el ' + formatOfferDate(offer.fecha_fin) + '</p>' +
                        '<a class="oferta-card__cta" href="https://wa.me/18097941824?text=' + message + '" target="_blank" rel="noopener" aria-label="Ordenar por WhatsApp ' + title + '">Ordenar por WhatsApp</a>' +
                    '</div>' +
                '</article>'
            );
        }).join(''));
    } catch (error) {
        render('<p class="ofertas-antojos__empty">No se pudieron cargar las ofertas. Pregunte en caja o por WhatsApp.</p>');
    }
}

const GRUPOS_TIPO = {
    refresco: ['refresco-coca-cola', 'refresco-rojo', 'refresco-merengue', 'refresco-pepsi'],
    cerveza: ['cerveza-corona', 'cerveza-modelo', 'cerveza-presidente', 'cerveza-presidente-light'],
    'jugos-naturales': ['jugo-limonada', 'jugo-cereza'],
};
const IDS_TIPO = new Set(Object.values(GRUPOS_TIPO).flat());

function hijosDeTipo(item, todos) {
    return (GRUPOS_TIPO[item.id] || []).map((id) => todos.find((x) => x.id === id)).filter(Boolean);
}

function controlPedido(item, todos) {
    const hijos = hijosDeTipo(item, todos);
    if (!hijos.length) {
        return '<label><input type="checkbox" name="pedido" value="' + escapeHtml(item.nombre) + '"> ' + escapeHtml(item.nombre) + '</label>';
    }
    return '<fieldset class="pedido-tipo"><legend>' + escapeHtml(item.nombre) + ' · Tipos</legend>' +
        hijos.map((h) => '<label>' + escapeHtml(h.nombre) +
            ' <input type="number" name="pedido-cant" min="0" max="99" value="0" data-nombre="' + escapeHtml(h.nombre) + '" aria-label="Cantidad de ' + escapeHtml(h.nombre) + '"></label>').join('') +
        '</fieldset>';
}

async function initDynamicMenu() {
    const menuGrid = document.querySelector('.menu-grid');
    const pedidoGrid = document.querySelector('.pedido-grid');
    const mesaForm = document.getElementById('mesa-digital');
    if (mesaForm && !mesaForm.dataset.listo) {
        mesaForm.dataset.listo = '1';
        mesaForm.addEventListener('submit', enviarMesa);
        // Enlace del QR de una mesa: menu.html?mesa=5 deja la mesa escrita.
        const mesaQr = new URLSearchParams(window.location.search).get('mesa') || '';
        if (/^[A-Za-z0-9áéíóúÁÉÍÓÚñÑ\- ]{1,12}$/.test(mesaQr)) mesaForm.mesa.value = mesaQr;
        pintarMesa();
    }
    if (!menuGrid) return;

    try {
        const data = await fetchJson('/data/menu_restaurante.json');
        const items = (data.articulos || [])
            .filter((item) => item.disponible)
            .sort((a, b) => (a.orden || 0) - (b.orden || 0) || String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'))
            .map((item) => ({ ...item, priceText: formatMenuPrice(item), foto: fotoDePlato(item) }));
        if (items.length === 0) return;

        const agrupar = (lista) => lista.filter((item) => !IDS_TIPO.has(item.id)).reduce((acc, item) => {
            if (!acc[item.categoria]) acc[item.categoria] = [];
            acc[item.categoria].push(item);
            return acc;
        }, {});
        // Alcohol aparte (2026-11-29): no se lista ni se pide sin confirmar 18 años, y solo en menu.html
        // (la página del pedido de mesa, sin anuncios). En la portada y el formulario de WhatsApp no sale.
        const grouped = agrupar(items.filter((item) => !REGLA_ALCOHOL.esAlcohol(item)));
        const alcohol = items.filter((item) => REGLA_ALCOHOL.esAlcohol(item));
        const alcoholAgrupado = Object.values(agrupar(alcohol)).flat();

        const categoriaHtml = (category, entries, esBebidaAlcoholica) => (
            '<div class="menu-category">' +
                '<h3>' + escapeHtml(category) + '</h3>' +
                '<ul>' +
                    entries.map((item) => {
                        const hijos = hijosDeTipo(item, items);
                        const marca = esBebidaAlcoholica ? ' data-alcohol="1"' : '';
                        return (
                        '<li class="menu-plato">' +
                            '<span>' + escapeHtml(item.nombre) + '</span>' +
                            '<span class="menu-price-dynamic"> · ' + escapeHtml(item.priceText) + '</span>' +
                            (hijos.length ? '<span class="menu-tipos">Tipos: ' + hijos.map((h) => escapeHtml(h.nombre)).join(' · ') + '</span>' : '') +
                            (item.foto || (mesaForm && category !== 'Mercancías')
                                ? '<span class="menu-plato-acciones">' +
                                    (item.foto ? '<button type="button" class="menu-foto-btn" data-foto="' + escapeHtml(item.foto) + '" data-nombre="' + escapeHtml(item.nombre) + '">Ver foto</button>' : '') +
                                    (mesaForm && category !== 'Mercancías' && !hijos.length ? '<button type="button" class="menu-mesa-btn" data-id="' + escapeHtml(item.id) + '" data-nombre="' + escapeHtml(item.nombre) + '"' + marca + '>Agregar a la mesa</button>' : '') +
                                    hijos.map((h) => mesaForm ? '<button type="button" class="menu-mesa-btn" data-id="' + escapeHtml(h.id) + '" data-nombre="' + escapeHtml(h.nombre) + '"' + marca + '>Agregar ' + escapeHtml(h.nombre) + '</button>' : '').join('') +
                                  '</span>'
                                : '') +
                        '</li>'
                        );
                    }).join('') +
                '</ul>' +
            '</div>'
        );

        let bloqueAlcohol = '';
        if (alcohol.length && mesaForm) {
            if (REGLA_ALCOHOL.edadConfirmada()) {
                bloqueAlcohol = categoriaHtml('Bebidas alcohólicas (solo mayores de 18)', alcoholAgrupado, true);
            } else if (REGLA_ALCOHOL.dijoMenor()) {
                bloqueAlcohol = '<div class="menu-category gate-18"><h3>Bebidas alcohólicas</h3><p>Indicaste que eres menor de 18 años: no puedes ver ni pedir bebidas alcohólicas.</p></div>';
            } else {
                bloqueAlcohol = '<div class="menu-category gate-18" data-gate-18><h3>Bebidas alcohólicas</h3>' +
                    '<p>Solo para mayores de 18 años, conforme a la ley dominicana. Para ver la lista y pedirlas, confirme su edad.</p>' +
                    '<p class="gate-18__acciones"><button type="button" class="btn btn-secondary" data-edad="si">Tengo 18 años o más</button> ' +
                    '<button type="button" class="btn btn-secondary" data-edad="no">Soy menor de 18</button></p></div>';
            }
        } else if (alcohol.length) {
            bloqueAlcohol = '<div class="menu-category gate-18"><h3>Bebidas alcohólicas</h3><p>Solo para mayores de 18 años. Están en la <a href="/menu.html">carta</a>, después de confirmar la edad.</p></div>';
        }

        menuGrid.innerHTML = Object.entries(grouped).map(([category, entries]) => categoriaHtml(category, entries, false)).join('') + bloqueAlcohol;

        menuGrid.querySelectorAll('.menu-foto-btn').forEach((btn) => {
            btn.addEventListener('click', () => verFotoPlato(btn.dataset.nombre || 'Plato', btn.dataset.foto || ''));
        });
        menuGrid.querySelectorAll('.menu-mesa-btn').forEach((btn) => {
            btn.addEventListener('click', () => agregarAMesa({ id: btn.dataset.id, nombre: btn.dataset.nombre || 'Plato', alcohol: btn.dataset.alcohol === '1' }));
        });
        menuGrid.querySelectorAll('[data-edad]').forEach((btn) => {
            btn.addEventListener('click', () => {
                REGLA_ALCOHOL.responderEdad(btn.dataset.edad === 'si');
                initDynamicMenu();
            });
        });

        if (pedidoGrid) {
            pedidoGrid.innerHTML = Object.entries(grouped)
                .filter(([category]) => category !== 'Mercancías')
                .map(([category, entries]) => (
                    '<div class="pedido-categoria">' +
                        '<h4>' + escapeHtml(category.replace('Antojos (', '').replace(')', '')) + '</h4>' +
                        '<div class="pedido-items">' +
                            entries.map((item) => controlPedido(item, items)).join('') +
                        '</div>' +
                    '</div>'
                )).join('');
        }
    } catch {
        // Static menu remains available if JSON cannot be loaded.
    }
}

async function initDynamicWashServices() {
    const select = document.getElementById('tipo-lavado');
    const servicesGrid = document.querySelector('#lavadero .services-grid');
    if (!select && !servicesGrid) return;

    try {
        const data = await fetchJson('/data/lavado_precios.json');
        const services = (data.servicios || [])
            .filter((service) => service.disponible)
            .sort((a, b) => (a.orden || 0) - (b.orden || 0) || String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'))
            .map((service) => ({ ...service, priceText: formatStaticPrice(service) }));
        if (services.length === 0) return;

        if (select) {
            const first = select.querySelector('option[value=""]');
            select.innerHTML = '';
            if (first) select.appendChild(first);

            services.forEach((service) => {
                const option = document.createElement('option');
                option.value = service.nombre + ' - ' + service.priceText;
                option.textContent = service.nombre + ' — ' + service.priceText;
                select.appendChild(option);
            });
        }

        if (servicesGrid) {
            const iconByCategory = {
                'Lavado Normal Exterior': '🚗',
                'Ofertas del Martes': '💰',
                'Lavado por Debajo': '⬇️',
                'Lavado del Motor': '🔧',
                'Servicios Premium': '✨'
            };
            const grouped = services.reduce((acc, service) => {
                if (!acc[service.categoria]) acc[service.categoria] = [];
                acc[service.categoria].push(service);
                return acc;
            }, {});

            servicesGrid.innerHTML = Object.entries(grouped).map(([category, entries]) => (
                '<article class="service-card">' +
                    '<div class="service-icon">' + (iconByCategory[category] || '📋') + '</div>' +
                    '<h3>' + escapeHtml(category) + '</h3>' +
                    '<ul class="price-list">' +
                        entries.map((service) => '<li><strong>' + escapeHtml(service.nombre) + ':</strong> ' + escapeHtml(service.priceText) + '</li>').join('') +
                    '</ul>' +
                '</article>'
            )).join('');
        }
    } catch {
        // Static reservation prices remain available if the API is not configured.
    }
}

/** Fecha de última modificación del HTML en formato RD (requiere atributo data-auto-date). */
function initFooterLastUpdated() {
    document.querySelectorAll('[data-auto-date]').forEach((el) => {
        const d = new Date(document.lastModified);
        if (Number.isNaN(d.getTime())) return;
        el.textContent =
            'Última actualización: ' +
            d.toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric' });
    });
}

function initGalleryLightbox() {
    const root = document.getElementById('gallery-lightbox');
    const imgEl = root?.querySelector('.gallery-lightbox-img');
    const closeBtn = root?.querySelector('.gallery-lightbox-close');
    const triggers = document.querySelectorAll('.gallery-trigger');

    if (!root || !imgEl || !closeBtn || triggers.length === 0) return;

    let lastFocus = null;

    const open = (src, alt) => {
        lastFocus = document.activeElement;
        imgEl.src = src;
        imgEl.alt = alt || '';
        root.hidden = false;
        document.body.style.overflow = 'hidden';
        closeBtn.focus();
    };

    const close = () => {
        root.hidden = true;
        imgEl.removeAttribute('src');
        imgEl.alt = '';
        document.body.style.overflow = '';
        if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
        lastFocus = null;
    };

    triggers.forEach((btn) => {
        btn.addEventListener('click', () => {
            const picture = btn.querySelector('img');
            if (!picture?.src) return;
            open(picture.currentSrc || picture.src, picture.alt || '');
        });
    });

    closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        close();
    });

    root.addEventListener('click', (e) => {
        if (e.target === root) close();
    });

    imgEl.addEventListener('click', (e) => e.stopPropagation());

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !root.hidden) close();
    });
}

function initMobileNav() {
    const toggle = document.querySelector('.nav-toggle');
    const navLinks = document.querySelector('.nav-links');

    if (!toggle || !navLinks) return;

    toggle.addEventListener('click', () => {
        navLinks.classList.toggle('active');
        toggle.classList.toggle('active');
        document.body.style.overflow = navLinks.classList.contains('active') ? 'hidden' : '';
    });

    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            navLinks.classList.remove('active');
            toggle.classList.remove('active');
            document.body.style.overflow = '';
        });
    });
}

function initScrollEffects() {
    const header = document.querySelector('.header');
    if (!header || window.innerWidth < 768) return;

    let lastScroll = 0;
    window.addEventListener('scroll', () => {
        const currentScroll = window.pageYOffset;
        if (currentScroll > 100 && currentScroll > lastScroll) {
            header.style.transform = 'translateY(-100%)';
        } else {
            header.style.transform = 'translateY(0)';
        }
        lastScroll = currentScroll;
    }, { passive: true });
}

const WHATSAPP_LAVADERO = '18097941824';
const WHATSAPP_ANTOJOS = '18097941824';

/**
 * Genera enlace de Google Calendar para que la administración pueda guardar el evento y poner alarma.
 * @param {string} title - Título del evento
 * @param {string} dateStr - Fecha YYYY-MM-DD
 * @param {string} timeStr - Hora HH:MM
 * @param {string} details - Descripción del evento
 * @param {number} durationMinutes - Duración en minutos (default 60)
 * @returns {string} URL de Google Calendar
 */
function buildCalendarLink(title, dateStr, timeStr, details, durationMinutes = 60) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const [h, min] = timeStr.split(':').map(Number);
    const start = new Date(y, m - 1, d, h, min, 0);
    const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
    const format = (dt) => dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '').slice(0, 15) + 'Z';
    const startStr = format(start);
    const endStr = format(end);
    const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: title,
        dates: `${startStr}/${endStr}`,
        details: details || ''
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function initReservarForm() {
    const btn = document.getElementById('btn-reservar-whatsapp');
    const fechaInput = document.getElementById('fecha');
    if (!btn) return;

    if (fechaInput) {
        const today = new Date().toISOString().split('T')[0];
        fechaInput.setAttribute('min', today);
    }

    btn.addEventListener('click', () => {
        const tipoLavado = document.getElementById('tipo-lavado')?.value;
        const fecha = document.getElementById('fecha')?.value;
        const hora = document.getElementById('hora')?.value;
        const placa = document.getElementById('placa')?.value;
        const descVehiculo = document.getElementById('desc-vehiculo')?.value;

        if (!tipoLavado || !fecha || !hora || !placa || !descVehiculo) {
            alert('Por favor complete todos los campos obligatorios.');
            return;
        }

        const fechaFormato = new Date(fecha + 'T12:00:00').toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        const detallesReserva = `Servicio: ${tipoLavado}\nPlaca: ${placa}\nVehículo: ${descVehiculo}\n\nReserva enviada desde la web`;
        const calendarLink = buildCalendarLink(
            `Reserva Lavado - ${placa} - ${tipoLavado.split(' - ')[0]}`,
            fecha,
            hora,
            detallesReserva,
            60
        );
        const mensaje = `*RESERVA DE LAVADO - Auto Lava Garcia*\n\n` +
            `🚗 *Servicio:* ${tipoLavado}\n` +
            `📅 *Fecha:* ${fechaFormato}\n` +
            `🕐 *Hora:* ${hora}\n` +
            `🔢 *Placa:* ${placa}\n` +
            `📝 *Vehículo:* ${descVehiculo}\n\n` +
            `📅 _Administración: guardar en calendario y poner alarma:_\n${calendarLink}\n\n` +
            `_Reserva enviada desde la web_`;

        const url = `https://wa.me/${WHATSAPP_LAVADERO}?text=${encodeURIComponent(mensaje)}`;
        window.open(url, '_blank');
    });
}

function initPedidoForm() {
    const btn = document.getElementById('btn-pedido-whatsapp');
    const recogerFechaInput = document.getElementById('recoger-fecha');
    if (!btn) return;

    if (recogerFechaInput) {
        const today = new Date().toISOString().split('T')[0];
        recogerFechaInput.setAttribute('min', today);
    }

    btn.addEventListener('click', () => {
        const checkboxes = document.querySelectorAll('#form-pedido input[name="pedido"]:checked');
        const cantidades = Array.from(document.querySelectorAll('#form-pedido input[name="pedido-cant"]'))
            .map((el) => ({ n: Number(el.value), nombre: el.dataset.nombre || '' }))
            .filter((x) => x.n > 0 && x.nombre);
        const instrucciones = document.getElementById('instrucciones')?.value || '';
        const recogerFecha = document.getElementById('recoger-fecha')?.value || '';
        const recogerHora = document.getElementById('recoger-hora')?.value || '';

        if (checkboxes.length === 0 && cantidades.length === 0) {
            alert('Por favor seleccione al menos un plato.');
            return;
        }

        const items = [
            ...Array.from(checkboxes).map((cb) => `• ${cb.value}`),
            ...cantidades.map((x) => `• ${x.n}× ${x.nombre}`),
        ].join('\n');
        let mensaje = `*PEDIDO - Antojos Bar Lounge* _(recoger en el lugar, pago en caja)_\n\n` +
            `🍽️ *Mi pedido:*\n${items}\n`;

        if (instrucciones.trim()) {
            mensaje += `\n📋 *Instrucciones:* ${instrucciones}\n`;
        }
        if (recogerFecha && recogerHora) {
            const fechaFormato = new Date(recogerFecha + 'T12:00:00').toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
            mensaje += `\n🕐 *Recoger:* ${fechaFormato} a las ${recogerHora}\n`;
            const detallesPedido = `Pedido para recoger:\n${items}${instrucciones.trim() ? '\nInstrucciones: ' + instrucciones : ''}\n\nEnviado desde la web`;
            const calendarLink = buildCalendarLink(
                'Pedido Antojos - Recoger',
                recogerFecha,
                recogerHora,
                detallesPedido,
                30
            );
            mensaje += `\n📅 _Administración: guardar en calendario y poner alarma:_\n${calendarLink}\n`;
        }
        mensaje += `\n_Enviado desde la web_`;

        const url = `https://wa.me/${WHATSAPP_ANTOJOS}?text=${encodeURIComponent(mensaje)}`;
        window.open(url, '_blank');
    });
}
