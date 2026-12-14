/**
 * Modelo en memoria del editor y su traducción desde/hacia XML.
 *
 *   modelo = { raiz, ifm, dm, elementos: [nodo] }
 *   nodo   = { uid, tipo, atrs: { nombre: 'texto tal cual' }, hijos: [nodo] }
 *
 * raiz, ifm y dm son el IFMLModel, el InteractionFlowModel y el DomainModel.
 * "elementos" son los hijos del InteractionFlowModel: lo que se ve en el lienzo.
 * Los atributos se guardan como texto, igual que en el XML; solo se escriben los
 * que el usuario puso, así un valor por defecto no ensucia el documento.
 * El uid es interno: identifica un nodo aunque su id cambie o esté vacío.
 */

import { TIPOS, PATRON_ID, leerBooleano, motivoRechazo, puedeContener } from './catalogo.js';
import { analizar } from './escaner.js';

let ultimoUid = 0;
const nuevoUid = () => `n${++ultimoUid}`;

export const UID_RAIZ = 'raiz';
export const UID_IFM = 'ifm';
export const UID_DM = 'dm';

// ---------------------------------------------------------------- XML -> modelo

const TRADUCCIONES = [
  [/Opening and ending tag mismatch: (\S+) line \d+ and (\S+)/, 'La etiqueta <$1> se cierra con </$2>.'],
  [/Extra content at the end of the document/, 'Hay contenido después de cerrar </IFMLModel>.'],
  [/Couldn't find end of Start Tag (\S+)/, 'A la etiqueta <$1> le falta cerrar con > o />.'],
  [/Premature end of data in tag (\S+)/, 'El documento termina sin cerrar <$1>.'],
  [/EndTag: '<\/' not found/, 'El documento termina sin cerrar todas las etiquetas.'],
  [/StartTag: invalid element name/, 'Hay un nombre de etiqueta no válido.'],
  [/Specification mandates value for attribute (\S+)/, 'El atributo "$1" no tiene valor.'],
  [/AttValue: " or ' expected/, 'El valor del atributo debe ir entre comillas.'],
  [/attributes construct error/, 'Un atributo está mal escrito.'],
  [/Attribute (\S+) redefined/, 'El atributo "$1" está repetido.'],
  [/Document is empty|Start tag expected/, 'El documento está vacío.'],
  [/expected '>'/, 'Falta un ">".'],
];

function errorDeSintaxis(parsererror) {
  const texto = parsererror.textContent.replace(/\s+/g, ' ');
  const pos = texto.match(/line (\d+) at column (\d+)/i) ?? texto.match(/(\d+)\D{1,20}(\d+)/);
  const crudo = (texto.match(/column \d+: (.*?)(Below is|$)/i)?.[1] ?? texto).trim();
  const traducida = TRADUCCIONES.find(([patron]) => patron.test(crudo));
  return {
    grave: true,
    severidad: 'error',
    mensaje: traducida ? crudo.match(traducida[0])[0].replace(traducida[0], traducida[1]) : crudo,
    linea: pos ? Number(pos[1]) : 1,
    columna: pos ? Number(pos[2]) : 1,
  };
}

const hijosElemento = (el) => [...el.childNodes].filter((n) => n.nodeType === 1);

function atributosDe(el) {
  const atrs = {};
  for (const a of el.attributes) {
    if (a.name === 'xmlns' || a.name.startsWith('xmlns:')) continue;
    atrs[a.name] = a.value;
  }
  return atrs;
}

/** Índice uid anterior por id y por ruta, para conservar identidad entre parseos. */
function indicesDe(anterior) {
  const porId = new Map();
  const porRuta = new Map();
  if (!anterior) return { porId, porRuta };
  const repetidos = new Set();
  recorrer(anterior.elementos, (nodo, _padre, ruta) => {
    const id = nodo.atrs.id;
    if (id) {
      if (porId.has(id)) repetidos.add(id);
      porId.set(id, nodo.uid);
    }
    porRuta.set(`${nodo.tipo}@${ruta}`, nodo.uid);
  });
  for (const id of repetidos) porId.delete(id);
  return { porId, porRuta };
}

/**
 * Texto XML -> { modelo, errores }.
 * modelo es null si el texto no se puede representar en el lienzo (XML mal
 * formado o estructura que el editor no entiende); los errores llevan línea.
 */
export function parsear(texto, anterior = null) {
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  const parsererror = doc.getElementsByTagName('parsererror')[0];
  if (parsererror) return { modelo: null, errores: [errorDeSintaxis(parsererror)] };

  // Línea de cada elemento: el escáner y el DOM recorren los elementos en el mismo orden.
  const escaneados = analizar(texto).elementos;
  const todos = [...doc.getElementsByTagName('*')];
  const lineaDe = (el) => {
    const esc = escaneados[todos.indexOf(el)];
    return esc ? texto.slice(0, esc.inicio).split('\n').length : 1;
  };
  const grave = (el, mensaje) => ({
    modelo: null,
    errores: [{ grave: true, severidad: 'error', mensaje, linea: el ? lineaDe(el) : 1 }],
  });

  const raiz = doc.documentElement;
  if (raiz.tagName !== 'IFMLModel') {
    return grave(raiz, `La raíz debe ser <IFMLModel> y es <${raiz.tagName}>.`);
  }
  const [ifmEl, dmEl, ...sobrantes] = hijosElemento(raiz);
  if (ifmEl?.tagName !== 'InteractionFlowModel' || dmEl?.tagName !== 'DomainModel' || sobrantes.length) {
    return grave(
      ifmEl ?? raiz,
      '<IFMLModel> debe contener un <InteractionFlowModel> y después un <DomainModel>, nada más.',
    );
  }
  const dmHijo = hijosElemento(dmEl)[0];
  if (dmHijo) return grave(dmHijo, '<DomainModel> todavía no admite elementos dentro.');

  const { porId, porRuta } = indicesDe(anterior);
  const usados = new Set();
  let fallo = null;

  const convertir = (el, tipoPadre, ruta) => {
    const tipo = el.tagName;
    const def = TIPOS[tipo];
    if (!def || def.estructural) {
      const caben = (tipoPadre ? TIPOS[tipoPadre].hijos : TIPOS.InteractionFlowModel.hijos).join(', ');
      fallo ??= grave(el, `<${tipo}> no es un elemento conocido. Aquí caben: ${caben || 'nada'}.`);
      return null;
    }
    if (!puedeContener(tipoPadre, tipo)) {
      fallo ??= grave(el, motivoRechazo(tipoPadre, tipo));
      return null;
    }
    const atrs = atributosDe(el);
    let uid = porId.get(atrs.id) ?? porRuta.get(`${tipo}@${ruta}`);
    if (!uid || usados.has(uid)) uid = nuevoUid();
    usados.add(uid);
    const hijos = hijosElemento(el).map((h, i) => convertir(h, tipo, `${ruta}/${i}`));
    return { uid, tipo, atrs, hijos };
  };

  const elementos = hijosElemento(ifmEl).map((el, i) => convertir(el, null, String(i)));
  if (fallo) return fallo;

  return {
    modelo: {
      raiz: { uid: UID_RAIZ, tipo: 'IFMLModel', atrs: atributosDe(raiz), hijos: [] },
      ifm: { uid: UID_IFM, tipo: 'InteractionFlowModel', atrs: atributosDe(ifmEl), hijos: [] },
      dm: { uid: UID_DM, tipo: 'DomainModel', atrs: atributosDe(dmEl), hijos: [] },
      elementos,
    },
    errores: [],
  };
}

// ---------------------------------------------------------------- modelo -> XML

const escapar = (v) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function etiquetaDeApertura(nodo) {
  const orden = TIPOS[nodo.tipo].atributos.map((a) => a.nombre);
  const claves = Object.keys(nodo.atrs);
  const ordenadas = [...orden.filter((k) => claves.includes(k)), ...claves.filter((k) => !orden.includes(k))];
  return `<${nodo.tipo}${ordenadas.map((k) => ` ${k}="${escapar(nodo.atrs[k])}"`).join('')}`;
}

export function serializar(modelo, sangria = '  ') {
  const lineas = [];
  const escribir = (nodo, hijos, nivel) => {
    const pre = sangria.repeat(nivel);
    if (!hijos.length) {
      lineas.push(`${pre}${etiquetaDeApertura(nodo)}/>`);
      return;
    }
    lineas.push(`${pre}${etiquetaDeApertura(nodo)}>`);
    for (const h of hijos) escribir(h, h.hijos, nivel + 1);
    lineas.push(`${pre}</${nodo.tipo}>`);
  };
  lineas.push(`${etiquetaDeApertura(modelo.raiz)}>`);
  escribir(modelo.ifm, modelo.elementos, 1);
  escribir(modelo.dm, [], 1);
  lineas.push('</IFMLModel>');
  return lineas.join('\n');
}

/**
 * Relaciona cada uid con su elemento en el texto ({inicio, fin, abre}).
 * Funciona porque el orden del documento coincide con el del modelo.
 */
export function ubicar(modelo, texto) {
  const escaneados = analizar(texto).elementos;
  const orden = [modelo.raiz, modelo.ifm];
  recorrer(modelo.elementos, (n) => orden.push(n));
  orden.push(modelo.dm);
  const mapa = new Map();
  orden.forEach((nodo, i) => {
    const esc = escaneados[i];
    if (esc && esc.nombre === nodo.tipo) mapa.set(nodo.uid, esc);
  });
  return mapa;
}

// ---------------------------------------------------------------- consultas

/** Recorre en preorden: fn(nodo, padre, ruta). */
export function recorrer(lista, fn, padre = null, ruta = '') {
  lista.forEach((nodo, i) => {
    const r = ruta ? `${ruta}/${i}` : String(i);
    fn(nodo, padre, r);
    recorrer(nodo.hijos, fn, nodo, r);
  });
}

export function todosLosNodos(modelo) {
  const lista = [modelo.raiz, modelo.ifm, modelo.dm];
  recorrer(modelo.elementos, (n) => lista.push(n));
  return lista;
}

/** { nodo, padre, lista, indice } o null. padre null = el lienzo. */
export function buscar(modelo, uid) {
  if (uid === UID_RAIZ) return { nodo: modelo.raiz };
  if (uid === UID_IFM) return { nodo: modelo.ifm };
  if (uid === UID_DM) return { nodo: modelo.dm };
  let hallado = null;
  const visitar = (lista, padre) => {
    lista.forEach((nodo, indice) => {
      if (hallado) return;
      if (nodo.uid === uid) hallado = { nodo, padre, lista, indice };
      else visitar(nodo.hijos, nodo);
    });
  };
  visitar(modelo.elementos, null);
  return hallado;
}

export function buscarPorId(modelo, id) {
  return todosLosNodos(modelo).find((n) => n.atrs.id === id) ?? null;
}

export function contiene(nodo, uid) {
  return nodo.uid === uid || nodo.hijos.some((h) => contiene(h, uid));
}

/** Valor efectivo de un atributo: lo escrito o el valor por defecto del catálogo. */
export function valorDe(nodo, atributo) {
  const crudo = nodo.atrs[atributo.nombre];
  if (atributo.tipo === 'boolean') return leerBooleano(crudo) ?? atributo.defecto ?? false;
  return crudo ?? '';
}

// ---------------------------------------------------------------- validación

/**
 * Comprueba lo que el usuario puede arreglar desde el panel de propiedades.
 * Devuelve [{ uid, atributo?, severidad: 'error' | 'aviso', mensaje }].
 */
export function validar(modelo) {
  const problemas = [];
  const todos = todosLosNodos(modelo);
  const cuenta = new Map();
  for (const n of todos) {
    const id = n.atrs.id?.trim();
    if (id) cuenta.set(id, (cuenta.get(id) ?? 0) + 1);
  }

  const revisar = (nodo, padre) => {
    const def = TIPOS[nodo.tipo];
    const p = (severidad, mensaje, atributo) => problemas.push({ uid: nodo.uid, severidad, mensaje, atributo });

    for (const atr of def.atributos) {
      const v = nodo.atrs[atr.nombre];
      if (atr.obligatorio && (v === undefined || v.trim() === '')) {
        p('error', `Falta ${atr.nombre === 'id' ? 'el id' : 'el name'}: es obligatorio.`, atr.nombre);
      } else if (atr.tipo === 'id' && !PATRON_ID.test(v)) {
        p('error', `"${v}" no sirve como id: debe empezar por una letra o "_" y no llevar espacios.`, 'id');
      } else if (atr.tipo === 'id' && cuenta.get(v.trim()) > 1) {
        p('error', `El id "${v}" está repetido. Cada elemento necesita uno distinto.`, 'id');
      } else if (atr.tipo === 'boolean' && v !== undefined && leerBooleano(v) === undefined) {
        p('error', `${atr.nombre} debe ser true o false, no "${v}".`, atr.nombre);
      }
    }
    for (const clave of Object.keys(nodo.atrs)) {
      if (!def.atributos.some((a) => a.nombre === clave)) {
        p('error', `${nodo.tipo} no tiene el atributo "${clave}".`, clave);
      }
    }
    if (def.minimoHijos && nodo.hijos.length < def.minimoHijos) {
      p('error', 'Un Form necesita al menos un SimpleField.');
    }
    // Reglas OCL de ViewContainer (metamodelo/core/reglas.py). Solo cuentan las
    // Windows hijas: un Form no es ViewContainer y no tiene isDefault.
    if (nodo.tipo === 'Window') {
      const xor = leerBooleano(nodo.atrs.isXOR) === true;
      const porDefecto = nodo.hijos.filter((h) => h.tipo === 'Window' && leerBooleano(h.atrs.isDefault) === true);
      if (xor && porDefecto.length !== 1) {
        p('error', porDefecto.length === 0
          ? 'Una Window XOR necesita exactamente una Window hija con isDefault. Añade una y actívale isDefault.'
          : `Una Window XOR necesita exactamente una Window hija con isDefault, y tiene ${porDefecto.length}.`, 'isXOR');
      }
      if (leerBooleano(nodo.atrs.isDefault) === true) {
        if (!padre) {
          p('aviso', 'isDefault no tiene efecto en una pantalla de primer nivel.', 'isDefault');
        } else if (leerBooleano(padre.atrs.isXOR) !== true) {
          p('error', `isDefault solo se permite si la Window que la contiene es XOR, y "${padre.atrs.id ?? ''}" no lo es.`, 'isDefault');
        }
      }
    }
  };

  revisar(modelo.raiz, null);
  revisar(modelo.ifm, null);
  recorrer(modelo.elementos, revisar);
  revisar(modelo.dm, null);
  return problemas;
}

// ---------------------------------------------------------------- edición

export const clonar = (modelo) => structuredClone(modelo);

export function idsUsados(modelo) {
  return new Set(todosLosNodos(modelo).map((n) => n.atrs.id).filter(Boolean));
}

/** Primer id libre con ese prefijo: w1, w2, ... */
export function idLibre(usados, prefijo) {
  let i = 1;
  while (usados.has(`${prefijo}${i}`)) i++;
  return `${prefijo}${i}`;
}

/** Nodo nuevo con id y name por defecto. Un Form nace con un campo para ser válido. */
export function crearNodo(modelo, tipo, usados = idsUsados(modelo)) {
  const def = TIPOS[tipo];
  const id = idLibre(usados, def.prefijo);
  usados.add(id);
  const numero = id.slice(def.prefijo.length);
  const nodo = { uid: nuevoUid(), tipo, atrs: { id, name: `${def.nombreDefecto} ${numero}` }, hijos: [] };
  if (tipo === 'Form') nodo.hijos.push(crearNodo(modelo, 'SimpleField', usados));
  return nodo;
}

/** Copia profunda con uids e ids nuevos. */
export function duplicarNodo(modelo, nodo, usados = idsUsados(modelo)) {
  const def = TIPOS[nodo.tipo];
  const id = idLibre(usados, def.prefijo);
  usados.add(id);
  return {
    uid: nuevoUid(),
    tipo: nodo.tipo,
    atrs: { ...nodo.atrs, id, name: nodo.atrs.name ? `${nodo.atrs.name} (copia)` : id },
    hijos: nodo.hijos.map((h) => duplicarNodo(modelo, h, usados)),
  };
}

/** Lista de hijos del contenedor: padreUid null = el lienzo. */
export function hijosDe(modelo, padreUid) {
  return padreUid ? buscar(modelo, padreUid)?.nodo.hijos : modelo.elementos;
}

export function quitar(modelo, uid) {
  const r = buscar(modelo, uid);
  if (!r?.lista) return null;
  r.lista.splice(r.indice, 1);
  return r.nodo;
}

export function insertar(modelo, padreUid, indice, nodo) {
  const lista = hijosDe(modelo, padreUid);
  lista.splice(Math.max(0, Math.min(indice ?? lista.length, lista.length)), 0, nodo);
}

/** Mueve un nodo a otro contenedor (o al lienzo). El índice es el de antes de quitarlo. */
export function mover(modelo, uid, padreUid, indice) {
  const origen = buscar(modelo, uid);
  if (!origen?.lista) return false;
  if (padreUid && contiene(origen.nodo, padreUid)) return false;
  const mismaLista = origen.lista === hijosDe(modelo, padreUid);
  quitar(modelo, uid);
  const destino = mismaLista && indice != null && indice > origen.indice ? indice - 1 : indice;
  insertar(modelo, padreUid, destino, origen.nodo);
  return true;
}
