/**
 * Lienzo central.
 *
 * Los hijos directos del InteractionFlowModel (Windows y Forms de primer nivel)
 * se colocan libremente: su posición no está en el XML (el XSD no la admite) y
 * se guarda aparte. Lo que va dentro de un contenedor se acomoda solo, en el
 * mismo orden que en el XML.
 *
 * El arrastre usa eventos de puntero propios (no el drag & drop de HTML) para
 * funcionar igual con zoom, y valida cada destino con las reglas del catálogo.
 */

import { TIPOS, motivoRechazo, puedeContener, leerBooleano } from './catalogo.js';
import { buscar, contiene } from './modelo.js';

const UMBRAL_ARRASTRE = 4;
const ZOOM_MIN = 0.25;
const ZOOM_MAX = 2;
const SEPARACION = 56;

const esc = (t) =>
  String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const INSIGNIAS = [
  ['isModal', 'modal', 'Se abre como diálogo modal'],
  ['isNewWindow', 'ventana nueva', 'Se abre en una ventana nueva'],
  ['isXOR', 'XOR', 'Solo se ve un hijo a la vez (pestañas)'],
  ['isLandmark', 'landmark', 'Accesible desde cualquier parte'],
  ['isDefault', 'por defecto', 'Se muestra primero dentro de su padre XOR'],
];

const VACIO = {
  Window: 'Suelta aquí un Form o una Window',
  Form: 'Suelta aquí un SimpleField',
};

/**
 * opciones: {
 *   modelo(), seleccion(), problemas(uid), bloqueado(), posiciones: Map,
 *   alSeleccionar(uid), alDobleClic(uid), alSoltarNuevo(tipo, padreUid, indice, punto),
 *   alMover(uid, padreUid, indice, punto), alReposicionar(), alClicPaleta(tipo), avisar(texto)
 * }
 */
export function crearLienzo(lienzo, opciones) {
  const mundo = lienzo.querySelector('.mundo');
  const etiquetaZoom = lienzo.querySelector('[data-zoom-valor]');
  const vacio = lienzo.querySelector('.lienzo-vacio');

  let vista = { x: 40, y: 40, z: 1 };
  try {
    const guardada = JSON.parse(localStorage.getItem('croma.vista'));
    if (guardada && Number.isFinite(guardada.z)) vista = guardada;
  } catch { /* sin almacenamiento: vista por defecto */ }

  function aplicarVista() {
    mundo.style.transform = `translate(${vista.x}px, ${vista.y}px) scale(${vista.z})`;
    const paso = 24 * vista.z;
    lienzo.style.backgroundSize = `${paso}px ${paso}px`;
    lienzo.style.backgroundPosition = `${vista.x}px ${vista.y}px`;
    if (etiquetaZoom) etiquetaZoom.textContent = `${Math.round(vista.z * 100)}%`;
    try { localStorage.setItem('croma.vista', JSON.stringify(vista)); } catch { /* opcional */ }
  }

  const aMundo = (cx, cy) => {
    const r = lienzo.getBoundingClientRect();
    return { x: (cx - r.left - vista.x) / vista.z, y: (cy - r.top - vista.y) / vista.z };
  };

  function zoomEn(factor, cx, cy) {
    const r = lienzo.getBoundingClientRect();
    const px = cx ?? r.left + r.width / 2;
    const py = cy ?? r.top + r.height / 2;
    const antes = aMundo(px, py);
    vista.z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, vista.z * factor));
    vista.x = px - r.left - antes.x * vista.z;
    vista.y = py - r.top - antes.y * vista.z;
    aplicarVista();
  }

  // ------------------------------------------------------------ dibujo

  function insignias(nodo) {
    return INSIGNIAS.filter(([atr]) => nodo.tipo === 'Window' && leerBooleano(nodo.atrs[atr]) === true)
      .map(([, texto, titulo]) => `<span class="insignia" title="${esc(titulo)}">${esc(texto)}</span>`)
      .join('');
  }

  function alerta(uid) {
    const lista = opciones.problemas(uid);
    if (!lista.length) return '';
    const grave = lista.some((p) => p.severidad === 'error');
    const texto = lista.map((p) => p.mensaje).join('\n');
    return `<span class="nodo-alerta ${grave ? 'es-error' : 'es-aviso'}" title="${esc(texto)}">!</span>`;
  }

  function dibujarNodo(nodo) {
    const el = document.createElement('div');
    el.className = `nodo nodo-${nodo.tipo.toLowerCase()}`;
    el.dataset.uid = nodo.uid;
    el.dataset.tipo = nodo.tipo;
    const problemas = opciones.problemas(nodo.uid);
    if (problemas.some((p) => p.severidad === 'error')) el.classList.add('con-error');
    if (leerBooleano(nodo.atrs.isModal) === true) el.classList.add('es-modal');
    if (leerBooleano(nodo.atrs.isXOR) === true) el.classList.add('es-xor');

    const nombre = nodo.atrs.name?.trim();
    const id = nodo.atrs.id?.trim();

    if (nodo.tipo === 'SimpleField') {
      el.innerHTML = `
        <span class="campo-nombre${nombre ? '' : ' falta'}">${esc(nombre || 'sin name')}</span>
        <span class="campo-caja"><span class="campo-id">${esc(id || 'sin id')}</span></span>
        ${alerta(nodo.uid)}`;
      return el;
    }

    el.innerHTML = `
      <div class="nodo-cab">
        <span class="nodo-glifo" aria-hidden="true"></span>
        <span class="nodo-titulos">
          <span class="nodo-tipo">«${nodo.tipo}»</span>
          <span class="nodo-nombre${nombre ? '' : ' falta'}">${esc(nombre || 'sin name')}</span>
        </span>
        <span class="nodo-id">${esc(id || 'sin id')}</span>
        ${alerta(nodo.uid)}
      </div>
      ${insignias(nodo) ? `<div class="nodo-insignias">${insignias(nodo)}</div>` : ''}`;

    const cuerpo = document.createElement('div');
    cuerpo.className = 'nodo-cuerpo';
    cuerpo.dataset.contenedor = nodo.uid;
    if (nodo.hijos.length) {
      for (const hijo of nodo.hijos) cuerpo.appendChild(dibujarNodo(hijo));
    } else {
      cuerpo.innerHTML = `<p class="nodo-vacio">${VACIO[nodo.tipo] ?? ''}</p>`;
    }
    el.appendChild(cuerpo);
    return el;
  }

  function render() {
    const modelo = opciones.modelo();
    mundo.replaceChildren();
    const sinPosicion = [];
    for (const nodo of modelo.elementos) {
      const el = dibujarNodo(nodo);
      el.classList.add('nodo-raiz');
      const pos = opciones.posiciones.get(nodo.uid);
      if (pos) {
        el.style.left = `${pos.x}px`;
        el.style.top = `${pos.y}px`;
      } else {
        sinPosicion.push(el);
      }
      mundo.appendChild(el);
    }

    // Los nodos nuevos o sin posición guardada se colocan a la derecha del resto.
    if (sinPosicion.length) {
      let derecha = 0;
      for (const el of mundo.children) {
        if (!sinPosicion.includes(el)) derecha = Math.max(derecha, el.offsetLeft + el.offsetWidth);
      }
      let x = derecha ? derecha + SEPARACION : 0;
      for (const el of sinPosicion) {
        opciones.posiciones.set(el.dataset.uid, { x, y: 0 });
        el.style.left = `${x}px`;
        el.style.top = '0px';
        x += el.offsetWidth + SEPARACION;
      }
      opciones.alReposicionar();
    }

    vacio.hidden = modelo.elementos.length > 0;
    marcarSeleccion(opciones.seleccion());
  }

  function marcarSeleccion(uid) {
    for (const el of mundo.querySelectorAll('.nodo.seleccionado')) el.classList.remove('seleccionado');
    if (uid) mundo.querySelector(`.nodo[data-uid="${CSS.escape(uid)}"]`)?.classList.add('seleccionado');
  }

  // ------------------------------------------------------------ arrastre

  let gesto = null;

  function crearFantasma(tipo, nombre) {
    const f = document.createElement('div');
    f.className = `fantasma fantasma-${tipo.toLowerCase()}`;
    f.innerHTML = `<span class="fantasma-tipo">«${tipo}»</span> <span>${esc(nombre)}</span><span class="fantasma-motivo"></span>`;
    document.body.appendChild(f);
    return f;
  }

  function limpiarDestino() {
    for (const el of lienzo.querySelectorAll('.destino-valido, .destino-invalido')) {
      el.classList.remove('destino-valido', 'destino-invalido');
    }
    lienzo.classList.remove('destino-valido', 'destino-invalido');
    lienzo.querySelector('.marca-insercion')?.remove();
  }

  /** ¿Dónde caería el elemento si se suelta en (cx, cy)? */
  function calcularDestino(cx, cy, tipo, uidMovido) {
    const bajo = document.elementFromPoint(cx, cy);
    if (!bajo || !lienzo.contains(bajo) || bajo.closest('.lienzo-controles, .lienzo-aviso')) return null;
    const modelo = opciones.modelo();

    // Sobre la cabecera de un contenedor que lo admite: va al final de ese contenedor.
    const cab = bajo.closest('.nodo-cab, .nodo-insignias');
    let cuerpo = bajo.closest('.nodo-cuerpo');
    if (cab) {
      const dueño = cab.closest('.nodo');
      if (puedeContener(dueño.dataset.tipo, tipo)) cuerpo = dueño.querySelector(':scope > .nodo-cuerpo');
    }

    if (!cuerpo) {
      const valido = puedeContener(null, tipo);
      return { elemento: lienzo, padreUid: null, valido, motivo: valido ? '' : motivoRechazo(null, tipo) };
    }

    const padreUid = cuerpo.dataset.contenedor;
    const padre = buscar(modelo, padreUid)?.nodo;
    if (!padre) return null;
    let valido = puedeContener(padre.tipo, tipo);
    let motivo = valido ? '' : motivoRechazo(padre.tipo, tipo);
    if (valido && uidMovido) {
      const movido = buscar(modelo, uidMovido)?.nodo;
      if (movido && contiene(movido, padreUid)) {
        valido = false;
        motivo = 'No se puede meter un elemento dentro de sí mismo.';
      }
    }

    // Índice: antes del primer hijo cuyo centro quede por debajo del puntero.
    const hijos = [...cuerpo.children].filter((h) => h.classList.contains('nodo'));
    let indice = hijos.length;
    for (let i = 0; i < hijos.length; i++) {
      if (hijos[i].dataset.uid === uidMovido) continue;
      const r = hijos[i].getBoundingClientRect();
      if (cy < r.top + r.height / 2) {
        indice = i;
        break;
      }
    }
    return { elemento: cuerpo, padreUid, indice, hijos, valido, motivo };
  }

  function mostrarDestino(destino) {
    limpiarDestino();
    if (!destino) return;
    destino.elemento.classList.add(destino.valido ? 'destino-valido' : 'destino-invalido');
    if (!destino.valido || !destino.padreUid) return;

    // Línea que marca dónde se insertará.
    const cuerpo = destino.elemento;
    const visibles = destino.hijos.filter((h) => h.dataset.uid !== gesto?.uid);
    if (!visibles.length) return;
    const rc = cuerpo.getBoundingClientRect();
    const antes = visibles.filter((h) => destino.hijos.indexOf(h) < destino.indice).length;
    const y = antes < visibles.length
      ? visibles[antes].getBoundingClientRect().top - rc.top - 5
      : visibles.at(-1).getBoundingClientRect().bottom - rc.top + 4;
    const marca = document.createElement('div');
    marca.className = 'marca-insercion';
    marca.style.top = `${y / vista.z}px`;
    cuerpo.appendChild(marca);
  }

  function empezarArrastre(e) {
    const g = gesto;
    g.arrastrando = true;
    document.body.classList.add('arrastrando-algo');
    if (g.modo === 'nuevo') {
      g.fantasma = crearFantasma(g.tipo, TIPOS[g.tipo].titulo);
    } else {
      g.el = mundo.querySelector(`.nodo[data-uid="${CSS.escape(g.uid)}"]`);
      g.el.classList.add('en-arrastre');
      if (g.esRaiz) {
        const pos = opciones.posiciones.get(g.uid) ?? { x: 0, y: 0 };
        const p = aMundo(e.clientX, e.clientY);
        g.agarre = { x: p.x - pos.x, y: p.y - pos.y };
      } else {
        const nodo = buscar(opciones.modelo(), g.uid).nodo;
        g.fantasma = crearFantasma(nodo.tipo, nodo.atrs.name || nodo.atrs.id || '');
      }
    }
  }

  function moverArrastre(e) {
    const g = gesto;
    if (g.fantasma) {
      g.fantasma.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 12}px)`;
    }
    if (g.esRaiz) {
      const p = aMundo(e.clientX, e.clientY);
      g.el.style.left = `${p.x - g.agarre.x}px`;
      g.el.style.top = `${p.y - g.agarre.y}px`;
    }
    g.destino = calcularDestino(e.clientX, e.clientY, g.tipo, g.uid);
    // Un nodo de primer nivel que se mueve por el lienzo no necesita resaltar el fondo.
    const soloMover = g.esRaiz && g.destino && !g.destino.padreUid;
    mostrarDestino(soloMover ? null : g.destino);
    if (g.fantasma) {
      const motivo = g.destino && !g.destino.valido ? g.destino.motivo : '';
      g.fantasma.querySelector('.fantasma-motivo').textContent = motivo;
      g.fantasma.classList.toggle('invalido', Boolean(motivo));
    }
    g.el?.classList.toggle('invalido', Boolean(g.esRaiz && g.destino && !g.destino.valido));
  }

  function terminarArrastre(e, cancelar) {
    const g = gesto;
    gesto = null;
    document.body.classList.remove('arrastrando-algo');
    g.fantasma?.remove();
    limpiarDestino();
    const d = cancelar ? null : g.destino;
    const punto = aMundo(e.clientX, e.clientY);

    if (g.modo === 'nuevo') {
      if (d?.valido) {
        opciones.alSoltarNuevo(g.tipo, d.padreUid, d.indice, { x: punto.x - 24, y: punto.y - 18 });
      } else if (d) {
        opciones.avisar(d.motivo);
      }
      return;
    }

    if (g.esRaiz && d && !d.padreUid) {
      opciones.posiciones.set(g.uid, {
        x: Math.round(punto.x - g.agarre.x),
        y: Math.round(punto.y - g.agarre.y),
      });
      opciones.alReposicionar();
      g.el.classList.remove('en-arrastre', 'invalido');
      return;
    }
    if (d?.valido) {
      const destinoPunto = g.esRaiz ? punto : { x: punto.x - 24, y: punto.y - 18 };
      opciones.alMover(g.uid, d.padreUid, d.indice, destinoPunto);
      return;
    }
    if (d && !cancelar) opciones.avisar(d.motivo);
    render();
  }

  function alMoverPuntero(e) {
    const g = gesto;
    if (!g) return;
    if (g.modo === 'pan') {
      vista.x = g.vista.x + (e.clientX - g.x0);
      vista.y = g.vista.y + (e.clientY - g.y0);
      g.movido = g.movido || Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > UMBRAL_ARRASTRE;
      aplicarVista();
      return;
    }
    if (!g.arrastrando) {
      if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < UMBRAL_ARRASTRE) return;
      if (opciones.bloqueado()) {
        opciones.avisar('Corrige el XML para volver a editar en el lienzo.');
        gesto = null;
        return;
      }
      empezarArrastre(e);
    }
    moverArrastre(e);
  }

  function alSoltarPuntero(e) {
    const g = gesto;
    if (!g) return;
    lienzo.classList.remove('paneando');
    if (g.modo === 'pan') {
      gesto = null;
      if (!g.movido) opciones.alSeleccionar(null);
      return;
    }
    if (!g.arrastrando) {
      gesto = null;
      if (g.modo === 'nuevo') opciones.alClicPaleta(g.tipo);
      return;
    }
    terminarArrastre(e, false);
  }

  window.addEventListener('pointermove', alMoverPuntero);
  window.addEventListener('pointerup', alSoltarPuntero);
  window.addEventListener('pointercancel', (e) => gesto?.arrastrando && terminarArrastre(e, true));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && gesto?.arrastrando) {
      e.preventDefault();
      terminarArrastre(e, true);
    }
  });

  lienzo.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    if (e.target.closest('.lienzo-controles, .lienzo-aviso')) return;
    const nodoEl = e.target.closest('.nodo');
    if (nodoEl && e.button === 0) {
      e.preventDefault();
      const uid = nodoEl.dataset.uid;
      opciones.alSeleccionar(uid);
      gesto = {
        modo: 'mover',
        uid,
        tipo: nodoEl.dataset.tipo,
        esRaiz: nodoEl.classList.contains('nodo-raiz'),
        x0: e.clientX,
        y0: e.clientY,
      };
      return;
    }
    e.preventDefault();
    lienzo.classList.add('paneando');
    gesto = { modo: 'pan', x0: e.clientX, y0: e.clientY, vista: { ...vista } };
  });

  lienzo.addEventListener('dblclick', (e) => {
    const nodoEl = e.target.closest('.nodo');
    if (nodoEl) opciones.alDobleClic(nodoEl.dataset.uid);
  });

  // Rueda: desplaza. Ctrl + rueda (o pellizco en el touchpad): zoom donde está el puntero.
  lienzo.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      zoomEn(Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY);
    } else {
      vista.x -= e.deltaX;
      vista.y -= e.deltaY;
      aplicarVista();
    }
  }, { passive: false });

  lienzo.querySelector('[data-zoom="mas"]')?.addEventListener('click', () => zoomEn(1.2));
  lienzo.querySelector('[data-zoom="menos"]')?.addEventListener('click', () => zoomEn(1 / 1.2));
  lienzo.querySelector('[data-zoom="ajustar"]')?.addEventListener('click', () => ajustar());
  lienzo.querySelector('[data-zoom-valor]')?.addEventListener('click', () => {
    zoomEn(1 / vista.z);
  });

  // ------------------------------------------------------------ vista

  function ajustar() {
    const nodos = [...mundo.children];
    if (!nodos.length) {
      vista = { x: 40, y: 40, z: 1 };
      aplicarVista();
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const el of nodos) {
      minX = Math.min(minX, el.offsetLeft);
      minY = Math.min(minY, el.offsetTop);
      maxX = Math.max(maxX, el.offsetLeft + el.offsetWidth);
      maxY = Math.max(maxY, el.offsetTop + el.offsetHeight);
    }
    const r = lienzo.getBoundingClientRect();
    const margen = 64;
    const z = Math.min(1.1, (r.width - margen * 2) / (maxX - minX), (r.height - margen * 2) / (maxY - minY));
    vista.z = Math.max(ZOOM_MIN, z);
    vista.x = (r.width - (maxX - minX) * vista.z) / 2 - minX * vista.z;
    vista.y = Math.max(margen, (r.height - (maxY - minY) * vista.z) / 2) - minY * vista.z;
    aplicarVista();
  }

  /** Lleva el nodo a la vista si está fuera, y lo hace destellar. */
  function mostrar(uid) {
    const el = mundo.querySelector(`.nodo[data-uid="${CSS.escape(uid)}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const rl = lienzo.getBoundingClientRect();
    const fuera = r.left < rl.left || r.right > rl.right || r.top < rl.top || r.bottom > rl.bottom;
    if (fuera) {
      vista.x += rl.left + rl.width / 2 - (r.left + r.width / 2);
      vista.y += rl.top + rl.height / 2 - (r.top + Math.min(r.height, rl.height * 0.6) / 2);
      aplicarVista();
    }
    el.classList.remove('destello');
    void el.offsetWidth;
    el.classList.add('destello');
  }

  aplicarVista();

  return {
    render,
    marcarSeleccion,
    mostrar,
    ajustar,
    zoom: (factor) => zoomEn(factor),
    /** La paleta llama a esto en su pointerdown: arrastrar crea, un clic añade. */
    arrastrarNuevo(tipo, e) {
      gesto = { modo: 'nuevo', tipo, x0: e.clientX, y0: e.clientY };
    },
    centroDelMundo() {
      const r = lienzo.getBoundingClientRect();
      return aMundo(r.left + r.width / 2, r.top + r.height / 3);
    },
  };
}
