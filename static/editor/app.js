/**
 * Orquestador del editor.
 *
 * Hay una sola fuente de verdad: estado.modelo. Cada cambio pasa por aplicar():
 *   - desde el lienzo o el panel de propiedades -> se reescribe el XML;
 *   - desde el XML -> se reconstruye el modelo (si el texto es válido).
 * Después se redibujan el lienzo, el panel, la estructura y las marcas de error,
 * y el backend vuelve a validar con el XSD y el metamodelo.
 *
 * El historial de deshacer es el del propio editor de XML: como todo cambio del
 * lienzo se escribe en el XML como una edición, Ctrl+Z deshace cualquier cosa.
 */

import { TIPOS, puedeContener, motivoRechazo } from './catalogo.js';
import { crearEditorXml } from './editor_xml.js';
import { crearLienzo } from './lienzo.js';
import {
  UID_DM, UID_IFM, UID_RAIZ, buscar, clonar, crearNodo, duplicarNodo, insertar, mover,
  parsear, quitar, serializar, ubicar, validar,
} from './modelo.js';
import { crearPropiedades } from './propiedades.js';

const $ = (sel) => document.querySelector(sel);
const esc = (t) =>
  String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const almacen = {
  leer(clave) {
    try { return localStorage.getItem(clave); } catch { return null; }
  },
  escribir(clave, valor) {
    try { localStorage.setItem(clave, valor); } catch { /* sin almacenamiento */ }
  },
};

const EJEMPLO = JSON.parse($('#datos-ejemplo').textContent);
const VACIO = `<IFMLModel id="m1" name="Nuevo modelo">
  <InteractionFlowModel id="ifm1" name="Interacción"/>
  <DomainModel id="dm1" name="Dominio"/>
</IFMLModel>`;

// ------------------------------------------------------------------ estado

const estado = {
  modelo: null,
  seleccion: null,
  problemas: [],
  porUid: new Map(),
  /** Errores graves del texto actual: el lienzo muestra el último modelo válido. */
  xmlRoto: null,
  servidor: { estado: 'pendiente' },
  posiciones: new Map(),
  archivos: null,
  archivoActivo: null,
};

function recalcular() {
  estado.problemas = validar(estado.modelo);
  estado.porUid = new Map();
  for (const p of estado.problemas) {
    if (!estado.porUid.has(p.uid)) estado.porUid.set(p.uid, []);
    estado.porUid.get(p.uid).push(p);
  }
}

const problemasDe = (uid) => estado.porUid.get(uid) ?? [];

// Posiciones del lienzo: en memoria por uid, guardadas por id.
function guardarPosiciones() {
  const porId = {};
  for (const nodo of estado.modelo.elementos) {
    const pos = estado.posiciones.get(nodo.uid);
    if (pos && nodo.atrs.id) porId[nodo.atrs.id] = pos;
  }
  almacen.escribir('croma.posiciones', JSON.stringify(porId));
}

function cargarPosiciones() {
  let porId = {};
  try { porId = JSON.parse(almacen.leer('croma.posiciones')) ?? {}; } catch { /* nada guardado */ }
  for (const nodo of estado.modelo.elementos) {
    const pos = porId[nodo.atrs.id];
    if (pos) estado.posiciones.set(nodo.uid, pos);
  }
}

// ------------------------------------------------------------------ arranque

const textoInicial = almacen.leer('croma.xml') ?? EJEMPLO;
{
  const r = parsear(textoInicial);
  estado.modelo = r.modelo ?? parsear(EJEMPLO).modelo;
  estado.xmlRoto = r.modelo ? null : r.errores;
}
recalcular();
cargarPosiciones();

// Hasta que Monaco cargue, un sustituto guarda el texto.
let editor = (() => {
  let texto = textoInicial;
  const nada = () => {};
  return {
    esMonaco: false,
    obtener: () => texto,
    establecer: (t) => { texto = t; },
    marcar: nada, resaltar: nada, irA: nada, deshacer: nada, rehacer: nada, zoom: () => 13,
    alternarAjuste: () => false, alternarMinimapa: () => false, plegarTodo: nada, desplegarTodo: nada,
    formatear: nada, tema: nada, enfocar: nada, tieneFoco: () => false, redimensionar: nada,
  };
})();

// ------------------------------------------------------------------ aplicar cambios

/**
 * origen: 'xml' (viene del texto), 'props' (escribiendo en un campo del panel)
 * o cualquier otro (lienzo, botones): en ese caso se reescribe el XML.
 */
function aplicar(modelo, origen, { seleccion } = {}) {
  estado.modelo = modelo;
  if (seleccion !== undefined) estado.seleccion = seleccion;
  if (estado.seleccion && !buscar(modelo, estado.seleccion)) estado.seleccion = null;
  recalcular();

  if (origen !== 'xml') {
    editor.establecer(serializar(modelo));
    estado.xmlRoto = null;
  }
  almacen.escribir('croma.xml', editor.obtener());

  lienzo.render();
  if (origen === 'props') propiedades.actualizarProblemas();
  else propiedades.render();
  renderEstructura();
  actualizarMarcas();
  resaltarEnXml(false);
  guardarPosiciones();
  programarValidacionServidor();
  pulsoSincronia();
}

/** Edita una copia del modelo. fn devuelve false para cancelar, o el uid a seleccionar. */
function editar(fn, origen = 'lienzo') {
  if (estado.xmlRoto) {
    avisar('Corrige el XML para volver a editar desde aquí.');
    return null;
  }
  const copia = clonar(estado.modelo);
  const resultado = fn(copia);
  if (resultado === false) return null;
  aplicar(copia, origen, typeof resultado === 'string' ? { seleccion: resultado } : {});
  return resultado;
}

// ------------------------------------------------------------------ texto XML

let temporizadorTexto = null;

function alCambiarTexto(texto, { inmediato } = {}) {
  almacen.escribir('croma.xml', texto);
  clearTimeout(temporizadorTexto);
  ponerEstado('escribiendo');
  temporizadorTexto = setTimeout(() => procesarTexto(texto), inmediato ? 0 : 260);
}

// Mientras se escribe, el XML pasa por estados inválidos (p. ej. justo al teclear
// "<"). El subrayado del editor es inmediato, pero el aviso grande del lienzo
// espera a que el error dure un momento.
const ESPERA_AVISO_ROTO = 1200;
let temporizadorRoto = null;
let avisoRotoVisible = false;

function procesarTexto(texto) {
  escribiendo = false;
  const r = parsear(texto, estado.modelo);
  if (!r.modelo) {
    const yaEstabaRoto = Boolean(estado.xmlRoto);
    estado.xmlRoto = r.errores;
    estado.servidor = { estado: 'pendiente' };
    clearTimeout(temporizadorServidor);
    if (!yaEstabaRoto) {
      propiedades.render();
      clearTimeout(temporizadorRoto);
      temporizadorRoto = setTimeout(() => {
        avisoRotoVisible = true;
        actualizarEstado();
      }, ESPERA_AVISO_ROTO);
    }
    actualizarMarcas();
    actualizarEstado();
    return;
  }
  clearTimeout(temporizadorRoto);
  avisoRotoVisible = false;
  estado.xmlRoto = null;
  aplicar(r.modelo, 'xml');
}

function formatearTexto(texto) {
  const r = parsear(texto, estado.modelo);
  if (!r.modelo) {
    avisar('Corrige los errores del XML antes de darle formato.');
    return null;
  }
  return serializar(r.modelo);
}

function actualizarMarcas() {
  const texto = editor.obtener();
  if (estado.xmlRoto) {
    editor.marcar(estado.xmlRoto.map((e) => ({ severidad: 'error', mensaje: e.mensaje, linea: e.linea, columna: e.columna })));
    return;
  }
  const ubicaciones = ubicar(estado.modelo, texto);
  const marcas = [];
  for (const p of estado.problemas) {
    const u = ubicaciones.get(p.uid);
    if (!u) continue;
    const atr = p.atributo && u.abre.atrs[p.atributo];
    marcas.push({
      severidad: p.severidad,
      mensaje: p.mensaje,
      desde: atr ? atr.inicio : u.abre.nombreInicio,
      hasta: atr ? atr.fin : u.abre.nombreFin,
    });
  }
  const s = estado.servidor;
  if (s.estado === 'error' && !marcas.some((m) => m.severidad === 'error')) {
    const lineas = s.lineas?.length ? s.lineas : [1];
    for (const linea of lineas) marcas.push({ severidad: 'error', mensaje: s.mensaje, linea });
  }
  editor.marcar(marcas);
}

function resaltarEnXml(revelar) {
  if (estado.xmlRoto || !estado.seleccion) {
    editor.resaltar(null);
    return;
  }
  const u = ubicar(estado.modelo, editor.obtener()).get(estado.seleccion);
  if (u) editor.resaltar(u.inicio, u.fin, revelar && modoIzquierdo() === 'xml');
  else editor.resaltar(null);
}

/** El cursor del XML selecciona en el lienzo el elemento donde está. */
function alMoverCursor(offset, texto) {
  if (estado.xmlRoto) return;
  let elegido = null;
  for (const [uid, u] of ubicar(estado.modelo, texto)) {
    if (u.inicio <= offset && offset < u.fin && (!elegido || u.inicio >= elegido.u.inicio)) elegido = { uid, u };
  }
  const uid = elegido && ![UID_RAIZ, UID_IFM, UID_DM].includes(elegido.uid) ? elegido.uid : null;
  if (uid !== estado.seleccion) seleccionar(uid, { mostrar: Boolean(uid), desdeXml: true });
}

// ------------------------------------------------------------------ validación del servidor

let temporizadorServidor = null;
let turnoServidor = 0;

function programarValidacionServidor() {
  clearTimeout(temporizadorServidor);
  estado.servidor = { estado: 'validando' };
  actualizarEstado();
  temporizadorServidor = setTimeout(validarEnServidor, 450);
}

async function validarEnServidor() {
  const turno = ++turnoServidor;
  try {
    const respuesta = await fetch('/api/validar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ xml: editor.obtener() }),
    });
    const datos = await respuesta.json();
    if (turno !== turnoServidor || estado.xmlRoto) return;
    estado.servidor = datos.ok ? { estado: 'ok' } : { estado: 'error', ...datos };
  } catch {
    if (turno !== turnoServidor) return;
    estado.servidor = { estado: 'sin-conexion' };
  }
  actualizarMarcas();
  actualizarEstado();
}

// ------------------------------------------------------------------ indicador de estado

const indicador = $('#estado');
let escribiendo = false;

function ponerEstado(valor) {
  escribiendo = valor === 'escribiendo';
  actualizarEstado();
}

function actualizarEstado() {
  const errores = estado.problemas.filter((p) => p.severidad === 'error');
  const avisos = estado.problemas.filter((p) => p.severidad === 'aviso');
  let tono;
  let texto;
  let titulo = '';

  if (estado.xmlRoto && avisoRotoVisible) {
    const e = estado.xmlRoto[0];
    tono = 'error';
    texto = `XML con errores en la línea ${e.linea}`;
    titulo = e.mensaje;
  } else if (escribiendo || estado.xmlRoto) {
    tono = 'neutro';
    texto = 'Leyendo el XML…';
  } else if (errores.length) {
    tono = 'error';
    texto = errores.length === 1 ? '1 problema en el modelo' : `${errores.length} problemas en el modelo`;
    titulo = errores.map((p) => p.mensaje).join('\n');
  } else if (estado.servidor.estado === 'validando' || estado.servidor.estado === 'pendiente') {
    tono = 'neutro';
    texto = 'Validando con el XSD…';
  } else if (estado.servidor.estado === 'error') {
    tono = 'error';
    texto = `Capa ${estado.servidor.capa ?? '?'}: ${estado.servidor.detalle ?? estado.servidor.mensaje}`;
    titulo = estado.servidor.mensaje;
  } else if (estado.servidor.estado === 'sin-conexion') {
    tono = 'aviso';
    texto = 'Sin conexión con el servidor';
    titulo = 'No se pudo validar con el XSD. ¿Está corriendo python app.py?';
  } else {
    tono = avisos.length ? 'aviso' : 'ok';
    texto = avisos.length
      ? `Válido, con ${avisos.length === 1 ? '1 aviso' : `${avisos.length} avisos`}`
      : 'Válido según el XSD y el metamodelo';
    titulo = avisos.map((p) => p.mensaje).join('\n');
  }
  indicador.dataset.tono = tono;
  indicador.querySelector('.estado-texto').textContent = texto;
  indicador.title = titulo;

  const mostrarRoto = Boolean(estado.xmlRoto && avisoRotoVisible);
  $('#lienzo').classList.toggle('bloqueado', mostrarRoto);
  const aviso = $('#lienzo-aviso');
  aviso.hidden = !mostrarRoto;
  if (mostrarRoto) {
    const e = estado.xmlRoto[0];
    aviso.querySelector('[data-detalle]').textContent = `Línea ${e.linea}: ${e.mensaje}`;
  }
}

function pulsoSincronia() {
  indicador.classList.remove('pulso');
  void indicador.offsetWidth;
  indicador.classList.add('pulso');
}

indicador.addEventListener('click', () => {
  if (estado.xmlRoto) {
    irALinea(estado.xmlRoto[0].linea);
    return;
  }
  const primero = estado.problemas.find((p) => p.severidad === 'error') ?? estado.problemas[0];
  if (primero) {
    const esEstructural = [UID_RAIZ, UID_IFM, UID_DM].includes(primero.uid);
    seleccionar(esEstructural ? null : primero.uid, { mostrar: true });
    if (primero.atributo) propiedades.enfocar(primero.atributo);
  } else if (estado.servidor.lineas?.length) {
    irALinea(estado.servidor.lineas[0]);
  }
});

function irALinea(linea) {
  cambiarModo('xml');
  const texto = editor.obtener();
  let offset = 0;
  for (let i = 1; i < linea; i++) offset = texto.indexOf('\n', offset) + 1;
  editor.irA(offset);
}

// ------------------------------------------------------------------ selección

function seleccionar(uid, { mostrar = false, desdeXml = false } = {}) {
  estado.seleccion = uid;
  lienzo.marcarSeleccion(uid);
  propiedades.render();
  renderEstructura();
  resaltarEnXml(!desdeXml);
  if (uid && mostrar) lienzo.mostrar(uid);
}

// ------------------------------------------------------------------ avisos

let temporizadorAviso = null;
function avisar(texto) {
  if (!texto) return;
  const brindis = $('#brindis');
  brindis.textContent = texto;
  brindis.classList.add('visible');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => brindis.classList.remove('visible'), 3200);
}

// ------------------------------------------------------------------ operaciones

function anadirDesdePaleta(tipo) {
  const modelo = estado.modelo;
  // Se busca el contenedor más cercano a la selección que admita el tipo.
  let destino;
  let actual = estado.seleccion ? buscar(modelo, estado.seleccion) : null;
  while (actual?.nodo) {
    if (puedeContener(actual.nodo.tipo, tipo)) {
      destino = actual.nodo.uid;
      break;
    }
    actual = actual.padre ? buscar(modelo, actual.padre.uid) : null;
  }
  if (destino === undefined && puedeContener(null, tipo)) destino = null;
  if (destino === undefined) {
    avisar(`${motivoRechazo(null, tipo)} Selecciona uno o arrastra el campo encima.`);
    return;
  }
  const uid = editar((m) => {
    const nodo = crearNodo(m, tipo);
    insertar(m, destino, undefined, nodo);
    if (destino === null) {
      const c = lienzo.centroDelMundo();
      estado.posiciones.set(nodo.uid, { x: Math.round(c.x - 140), y: Math.round(c.y - 40) });
    }
    return nodo.uid;
  });
  if (uid) lienzo.mostrar(uid);
}

function eliminar(uid) {
  const r = uid && buscar(estado.modelo, uid);
  if (!r?.lista) return;
  const nombre = r.nodo.atrs.name || r.nodo.atrs.id || r.nodo.tipo;
  const hecho = editar((m) => {
    quitar(m, uid);
    // Tras borrar queda seleccionado el contenedor; si era de primer nivel, nada.
    return r.padre ? r.padre.uid : true;
  });
  if (hecho !== null) avisar(`«${r.nodo.tipo}» ${nombre} eliminado. Ctrl+Z lo recupera.`);
}

function duplicar(uid) {
  const r = uid && buscar(estado.modelo, uid);
  if (!r?.lista) return;
  editar((m) => {
    const original = buscar(m, uid);
    const copia = duplicarNodo(m, original.nodo);
    original.lista.splice(original.indice + 1, 0, copia);
    if (!original.padre) {
      const p = estado.posiciones.get(uid) ?? { x: 0, y: 0 };
      estado.posiciones.set(copia.uid, { x: p.x + 32, y: p.y + 32 });
    }
    return copia.uid;
  });
}

// ------------------------------------------------------------------ componentes

const lienzo = crearLienzo($('#lienzo'), {
  modelo: () => estado.modelo,
  seleccion: () => estado.seleccion,
  problemas: problemasDe,
  bloqueado: () => Boolean(estado.xmlRoto),
  posiciones: estado.posiciones,
  alSeleccionar: (uid) => {
    if (uid !== estado.seleccion) seleccionar(uid);
  },
  alDobleClic: (uid) => {
    seleccionar(uid);
    propiedades.enfocar('name');
  },
  alSoltarNuevo: (tipo, padreUid, indice, punto) => {
    editar((m) => {
      const nodo = crearNodo(m, tipo);
      insertar(m, padreUid, indice, nodo);
      if (!padreUid) estado.posiciones.set(nodo.uid, { x: Math.round(punto.x), y: Math.round(punto.y) });
      return nodo.uid;
    });
  },
  alMover: (uid, padreUid, indice, punto) => {
    editar((m) => {
      if (!mover(m, uid, padreUid, indice)) return false;
      if (padreUid) estado.posiciones.delete(uid);
      else estado.posiciones.set(uid, { x: Math.round(punto.x), y: Math.round(punto.y) });
      return uid;
    });
  },
  alReposicionar: guardarPosiciones,
  alClicPaleta: anadirDesdePaleta,
  avisar,
});

const propiedades = crearPropiedades($('#propiedades'), {
  modelo: () => estado.modelo,
  seleccion: () => estado.seleccion,
  problemas: problemasDe,
  bloqueado: () => Boolean(estado.xmlRoto),
  alCambiarAtributo: (uid, nombre, valor) => {
    const escribiendoTexto = valor !== undefined && (nombre === 'id' || nombre === 'name');
    editar((m) => {
      const nodo = buscar(m, uid).nodo;
      if (valor === undefined) delete nodo.atrs[nombre];
      else nodo.atrs[nombre] = valor;
    }, escribiendoTexto ? 'props' : 'panel');
  },
  alEliminar: eliminar,
  alDuplicar: duplicar,
  alSeleccionar: (uid, opciones) => seleccionar(uid, opciones),
  alAnadirHijo: (uid, tipo) => {
    editar((m) => {
      const nodo = crearNodo(m, tipo);
      insertar(m, uid, undefined, nodo);
      return nodo.uid;
    });
  },
});

// ------------------------------------------------------------------ estructura (árbol)

function renderEstructura() {
  const arbol = $('#arbol');
  const fila = (nodo, nivel) => {
    const problemas = problemasDe(nodo.uid);
    const marca = problemas.some((p) => p.severidad === 'error')
      ? '<span class="arbol-marca es-error" title="Tiene errores"></span>'
      : problemas.length ? '<span class="arbol-marca es-aviso" title="Tiene avisos"></span>' : '';
    return `
      <li>
        <button type="button" class="arbol-fila${nodo.uid === estado.seleccion ? ' seleccionada' : ''}"
                data-uid="${nodo.uid}" style="--nivel:${nivel}">
          <span class="glifo glifo-${nodo.tipo.toLowerCase()}" aria-hidden="true"></span>
          <span class="arbol-nombre">${esc(nodo.atrs.name || 'sin name')}</span>
          <span class="arbol-id">${esc(nodo.atrs.id || '')}</span>
          ${marca}
        </button>
      </li>
      ${nodo.hijos.map((h) => fila(h, nivel + 1)).join('')}`;
  };
  arbol.innerHTML = estado.modelo.elementos.length
    ? estado.modelo.elementos.map((n) => fila(n, 0)).join('')
    : '<li class="arbol-vacio">Aún no hay elementos.</li>';
}

$('#arbol').addEventListener('click', (e) => {
  const boton = e.target.closest('[data-uid]');
  if (boton) seleccionar(boton.dataset.uid, { mostrar: true });
});

// ------------------------------------------------------------------ paleta

for (const item of document.querySelectorAll('.paleta-item')) {
  item.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    lienzo.arrastrarNuevo(item.dataset.tipo, e);
  });
  item.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      anadirDesdePaleta(item.dataset.tipo);
    }
  });
}

// ------------------------------------------------------------------ panel izquierdo: elementos / XML

const app = $('.app');
const anchos = { elementos: 272, xml: 460 };
try { Object.assign(anchos, JSON.parse(almacen.leer('croma.anchos')) ?? {}); } catch { /* por defecto */ }
let anchoDerecho = Number(almacen.leer('croma.ancho-der')) || 320;

const modoIzquierdo = () => app.dataset.modo;

function aplicarAnchos() {
  app.style.setProperty('--ancho-izq', `${anchos[modoIzquierdo()]}px`);
  app.style.setProperty('--ancho-der', `${anchoDerecho}px`);
}

function cambiarModo(modo) {
  app.dataset.modo = modo;
  for (const tab of document.querySelectorAll('[data-modo-boton]')) {
    const activo = tab.dataset.modoBoton === modo;
    tab.setAttribute('aria-selected', String(activo));
    tab.tabIndex = activo ? 0 : -1;
  }
  $('#vista-elementos').hidden = modo !== 'elementos';
  $('#vista-xml').hidden = modo !== 'xml';
  aplicarAnchos();
  almacen.escribir('croma.modo', modo);
  if (modo === 'xml') {
    requestAnimationFrame(() => {
      editor.redimensionar();
      resaltarEnXml(true);
    });
  }
}

for (const tab of document.querySelectorAll('[data-modo-boton]')) {
  tab.addEventListener('click', () => cambiarModo(tab.dataset.modoBoton));
}
$('.conmutador').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const siguiente = modoIzquierdo() === 'xml' ? 'elementos' : 'xml';
  cambiarModo(siguiente);
  document.querySelector(`[data-modo-boton="${siguiente}"]`).focus();
});

// Divisores arrastrables entre paneles.
function hacerDivisor(divisor, alMover) {
  divisor.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    divisor.setPointerCapture(e.pointerId);
    divisor.classList.add('activo');
    document.body.classList.add('redimensionando');
    const mover = (ev) => alMover(ev);
    const soltar = () => {
      divisor.classList.remove('activo');
      document.body.classList.remove('redimensionando');
      divisor.removeEventListener('pointermove', mover);
      divisor.removeEventListener('pointerup', soltar);
      almacen.escribir('croma.anchos', JSON.stringify(anchos));
      almacen.escribir('croma.ancho-der', String(anchoDerecho));
      almacen.escribir('croma.alto-cajon', String(altoCajon));
      editor.redimensionar();
    };
    divisor.addEventListener('pointermove', mover);
    divisor.addEventListener('pointerup', soltar);
  });
}

const limite = (v, min, max) => Math.min(max, Math.max(min, v));
hacerDivisor($('[data-divisor="izq"]'), (e) => {
  anchos[modoIzquierdo()] = limite(e.clientX, 220, window.innerWidth * 0.7);
  aplicarAnchos();
});
hacerDivisor($('[data-divisor="der"]'), (e) => {
  anchoDerecho = limite(window.innerWidth - e.clientX, 260, window.innerWidth * 0.45);
  aplicarAnchos();
});

// Herramientas del editor XML.
const zoomXml = $('[data-xml-zoom-valor]');
document.querySelector('.xml-herramientas').addEventListener('click', (e) => {
  const boton = e.target.closest('button');
  if (!boton) return;
  const accion = boton.dataset.xml;
  if (accion === 'menos') editor.zoom(-1);
  if (accion === 'mas') editor.zoom(1);
  if (accion === 'reiniciar') editor.zoom(0);
  if (accion === 'ajuste') boton.setAttribute('aria-pressed', String(editor.alternarAjuste()));
  if (accion === 'minimapa') boton.setAttribute('aria-pressed', String(editor.alternarMinimapa()));
  if (accion === 'plegar') editor.plegarTodo();
  if (accion === 'desplegar') editor.desplegarTodo();
  if (accion === 'formatear') editor.formatear();
  if (accion === 'ancho') {
    const ancho = anchos.xml < window.innerWidth * 0.5;
    anchos.xml = ancho ? Math.round(window.innerWidth * 0.6) : 460;
    boton.setAttribute('aria-pressed', String(ancho));
    aplicarAnchos();
    almacen.escribir('croma.anchos', JSON.stringify(anchos));
  }
});

// ------------------------------------------------------------------ cajón de código generado

const cajon = $('#cajon');
let altoCajon = Number(almacen.leer('croma.alto-cajon')) || 340;

function abrirCajon(abierto) {
  cajon.dataset.abierto = String(abierto);
  cajon.style.setProperty('--alto-cajon', `${altoCajon}px`);
  $('#btn-cajon').setAttribute('aria-expanded', String(abierto));
}

hacerDivisor($('[data-divisor="cajon"]'), (e) => {
  const centro = $('.centro').getBoundingClientRect();
  altoCajon = limite(centro.bottom - e.clientY, 160, centro.height - 120);
  abrirCajon(true);
});

$('#btn-cajon').addEventListener('click', () => abrirCajon(cajon.dataset.abierto !== 'true'));

function renderCajon(error) {
  const pestanas = $('#pestanas');
  const cuerpo = $('#cajon-cuerpo');
  if (error) {
    pestanas.innerHTML = '';
    cuerpo.innerHTML = `
      <div class="cajon-error">
        <p class="cajon-error-titulo">No se pudo generar el código</p>
        <p>${esc(error)}</p>
      </div>`;
    return;
  }
  const nombres = Object.keys(estado.archivos ?? {});
  if (!nombres.length) {
    pestanas.innerHTML = '';
    cuerpo.innerHTML = '<p class="cajon-vacio">El modelo no tiene pantallas de primer nivel. Añade una Window al lienzo.</p>';
    return;
  }
  if (!nombres.includes(estado.archivoActivo)) estado.archivoActivo = nombres[0];
  pestanas.innerHTML = nombres.map((n) => `
    <button type="button" role="tab" class="pestana" data-archivo="${esc(n)}"
            aria-selected="${n === estado.archivoActivo}">${esc(n)}</button>`).join('');
  const codigo = estado.archivos[estado.archivoActivo];
  cuerpo.innerHTML = `
    <div class="cajon-vista">
      <p class="cajon-subtitulo">Vista previa</p>
      <iframe title="Vista previa de ${esc(estado.archivoActivo)}"></iframe>
    </div>
    <div class="cajon-codigo">
      <p class="cajon-subtitulo">HTML <button type="button" class="boton-mini" id="btn-copiar">Copiar</button></p>
      <pre><code></code></pre>
    </div>`;
  cuerpo.querySelector('iframe').srcdoc = codigo;
  cuerpo.querySelector('code').textContent = codigo;
}

$('#pestanas').addEventListener('click', (e) => {
  const p = e.target.closest('[data-archivo]');
  if (!p) return;
  estado.archivoActivo = p.dataset.archivo;
  renderCajon();
});

$('#cajon-cuerpo').addEventListener('click', async (e) => {
  if (e.target.id !== 'btn-copiar') return;
  try {
    await navigator.clipboard.writeText(estado.archivos[estado.archivoActivo]);
    e.target.textContent = 'Copiado';
    setTimeout(() => { e.target.textContent = 'Copiar'; }, 1400);
  } catch {
    avisar('El navegador no dejó copiar. Selecciona el código y usa Ctrl+C.');
  }
});

async function generar() {
  const boton = $('#btn-generar');
  boton.disabled = true;
  boton.classList.add('cargando');
  try {
    const respuesta = await fetch('/api/generar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ xml: editor.obtener() }),
    });
    const datos = await respuesta.json();
    if (datos.ok) {
      estado.archivos = datos.archivos;
      renderCajon();
    } else {
      renderCajon(datos.mensaje);
    }
  } catch {
    renderCajon('No hay conexión con el servidor. Comprueba que python app.py sigue en marcha.');
  } finally {
    boton.disabled = false;
    boton.classList.remove('cargando');
    abrirCajon(true);
  }
}

$('#btn-generar').addEventListener('click', generar);

// ------------------------------------------------------------------ barra superior

function reemplazarTexto(texto) {
  estado.posiciones.clear();
  editor.establecer(texto);
  estado.seleccion = null;
  procesarTexto(texto);
  requestAnimationFrame(() => lienzo.ajustar());
}

$('#btn-deshacer').addEventListener('click', () => editor.deshacer());
$('#btn-rehacer').addEventListener('click', () => editor.rehacer());
$('#btn-nuevo').addEventListener('click', () => {
  reemplazarTexto(VACIO);
  avisar('Modelo vacío. Ctrl+Z recupera el anterior.');
});
$('#btn-ejemplo').addEventListener('click', () => reemplazarTexto(EJEMPLO));
$('#btn-descargar').addEventListener('click', () => {
  const blob = new Blob([editor.obtener()], { type: 'application/xml' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = `${estado.modelo.raiz.atrs.id || 'modelo'}.xml`;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
});
$('#btn-volver-valido').addEventListener('click', () => {
  editor.establecer(serializar(estado.modelo));
  procesarTexto(editor.obtener());
});
$('#btn-ver-error').addEventListener('click', () => estado.xmlRoto && irALinea(estado.xmlRoto[0].linea));

// Tema claro / oscuro: sigue al sistema hasta que el usuario elige.
const medios = window.matchMedia('(prefers-color-scheme: dark)');
const esOscuro = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : medios.matches;
};
function aplicarTema() {
  editor.tema(esOscuro());
  $('#btn-tema').setAttribute('aria-label', esOscuro() ? 'Usar tema claro' : 'Usar tema oscuro');
}
{
  const guardado = almacen.leer('croma.tema');
  if (guardado) document.documentElement.dataset.theme = guardado;
}
$('#btn-tema').addEventListener('click', () => {
  const nuevo = esOscuro() ? 'light' : 'dark';
  document.documentElement.dataset.theme = nuevo;
  almacen.escribir('croma.tema', nuevo);
  aplicarTema();
});
medios.addEventListener('change', aplicarTema);

// ------------------------------------------------------------------ teclado

const escribiendoEnCampo = (el) =>
  el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

window.addEventListener('keydown', (e) => {
  const enEditor = editor.tieneFoco();
  const enCampo = escribiendoEnCampo(document.activeElement);
  const ctrl = e.ctrlKey || e.metaKey;

  if (ctrl && e.key === 'Enter') {
    e.preventDefault();
    generar();
    return;
  }
  if (enEditor || enCampo) return;

  if (ctrl && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) editor.rehacer();
    else editor.deshacer();
  } else if (ctrl && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    editor.rehacer();
  } else if (ctrl && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    duplicar(estado.seleccion);
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && estado.seleccion) {
    e.preventDefault();
    eliminar(estado.seleccion);
  } else if (e.key === 'Escape' && estado.seleccion) {
    seleccionar(null);
  }
});

// ------------------------------------------------------------------ inicio

cambiarModo(almacen.leer('croma.modo') === 'xml' ? 'xml' : 'elementos');
abrirCajon(false);
avisoRotoVisible = Boolean(estado.xmlRoto);
lienzo.render();
propiedades.render();
renderEstructura();
actualizarEstado();
if (!estado.xmlRoto) programarValidacionServidor();
if (!almacen.leer('croma.vista')) requestAnimationFrame(() => lienzo.ajustar());

const tamanoXml = Number(almacen.leer('croma.tamano-xml')) || undefined;
crearEditorXml($('#editor-xml'), {
  texto: editor.obtener(),
  oscuro: esOscuro(),
  tamano: tamanoXml,
  alCambiar: alCambiarTexto,
  alMoverCursor,
  formatear: formatearTexto,
  alZoom: (tamano, porcentaje) => {
    zoomXml.textContent = `${porcentaje}%`;
    almacen.escribir('croma.tamano-xml', String(tamano));
  },
}).then((real) => {
  editor = real;
  $('#editor-xml').classList.add('listo');
  zoomXml.textContent = `${Math.round((real.tamano() / 13) * 100)}%`;
  if (!real.esMonaco) $('#vista-xml').classList.add('sin-monaco');
  aplicarTema();
  actualizarMarcas();
  resaltarEnXml(true);
});
