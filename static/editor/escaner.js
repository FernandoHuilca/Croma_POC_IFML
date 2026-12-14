/**
 * Escáner tolerante de XML.
 *
 * DOMParser dice si el documento es válido, pero no dónde está cada elemento.
 * Este escáner recorre el texto (aunque esté a medio escribir) y devuelve las
 * etiquetas con sus posiciones. Lo usan el autocompletado, el hover, el
 * renombrado en pareja y la relación entre líneas del XML y nodos del lienzo.
 */

const ES_NOMBRE = /[^\s/>="'<]/;
const ES_ESPACIO = /\s/;

/**
 * Devuelve las etiquetas del texto en orden:
 * { tipo: 'abre' | 'cierra' | 'vacio', nombre, inicio, fin, nombreInicio,
 *   nombreFin, completa, atrs: { nombre: { valor, inicio, valorInicio, fin, valorAbierto } } }
 */
export function escanear(texto) {
  const etiquetas = [];
  const n = texto.length;
  let i = 0;

  while (i < n) {
    const lt = texto.indexOf('<', i);
    if (lt < 0) break;

    // Comentarios, CDATA, instrucciones y DOCTYPE no son elementos.
    const saltos = [['<!--', '-->'], ['<![CDATA[', ']]>'], ['<?', '?>'], ['<!', '>']];
    const salto = saltos.find(([abre]) => texto.startsWith(abre, lt));
    if (salto) {
      const fin = texto.indexOf(salto[1], lt + salto[0].length);
      i = fin < 0 ? n : fin + salto[1].length;
      continue;
    }

    const cierra = texto[lt + 1] === '/';
    let j = lt + (cierra ? 2 : 1);
    const nombreInicio = j;
    while (j < n && ES_NOMBRE.test(texto[j])) j++;

    const etiqueta = {
      tipo: cierra ? 'cierra' : 'abre',
      nombre: texto.slice(nombreInicio, j),
      inicio: lt,
      fin: n,
      nombreInicio,
      nombreFin: j,
      completa: false,
      atrs: {},
    };

    while (j < n) {
      const c = texto[j];
      if (c === '>') {
        etiqueta.fin = j + 1;
        etiqueta.completa = true;
        if (!cierra && texto[j - 1] === '/') etiqueta.tipo = 'vacio';
        j++;
        break;
      }
      if (c === '<') {
        // Etiqueta sin terminar: empieza otra.
        etiqueta.fin = j;
        break;
      }
      if (ES_NOMBRE.test(c)) {
        const atr = { nombre: '', inicio: j };
        while (j < n && ES_NOMBRE.test(texto[j])) j++;
        atr.nombre = texto.slice(atr.inicio, j);
        atr.fin = j;
        let k = j;
        while (k < n && ES_ESPACIO.test(texto[k])) k++;
        if (texto[k] === '=') {
          k++;
          while (k < n && ES_ESPACIO.test(texto[k])) k++;
          const comilla = texto[k];
          if (comilla === '"' || comilla === "'") {
            const cierre = texto.indexOf(comilla, k + 1);
            atr.valorInicio = k + 1;
            if (cierre < 0) {
              atr.valor = texto.slice(k + 1);
              atr.valorAbierto = true;
              atr.fin = n;
              j = n;
            } else {
              atr.valor = texto.slice(k + 1, cierre);
              atr.fin = cierre + 1;
              j = cierre + 1;
            }
          } else {
            j = k;
          }
        }
        etiqueta.atrs[atr.nombre] = atr;
        continue;
      }
      j++;
    }

    etiquetas.push(etiqueta);
    i = Math.max(j, lt + 1);
  }
  return etiquetas;
}

/**
 * Empareja aperturas y cierres. Devuelve los elementos en orden de documento:
 * { nombre, inicio, fin, abre, cierra, padre, profundidad }.
 */
export function emparejar(etiquetas, largo) {
  const elementos = [];
  const pila = [];
  for (const etiqueta of etiquetas) {
    if (etiqueta.tipo === 'cierra') {
      const pos = pila.map((e) => e.nombre).lastIndexOf(etiqueta.nombre);
      if (pos < 0) continue;
      while (pila.length > pos) {
        const el = pila.pop();
        el.fin = pila.length === pos ? etiqueta.fin : etiqueta.inicio;
        if (pila.length === pos) el.cierra = etiqueta;
      }
      continue;
    }
    const el = {
      nombre: etiqueta.nombre,
      inicio: etiqueta.inicio,
      fin: etiqueta.tipo === 'vacio' ? etiqueta.fin : largo,
      abre: etiqueta,
      cierra: null,
      padre: pila.at(-1) ?? null,
      profundidad: pila.length,
    };
    elementos.push(el);
    if (etiqueta.tipo === 'abre') pila.push(el);
  }
  return elementos;
}

export function analizar(texto) {
  const etiquetas = escanear(texto);
  return { etiquetas, elementos: emparejar(etiquetas, texto.length) };
}

/** Elemento más interno que contiene la posición. */
export function elementoEn(elementos, offset) {
  let mejor = null;
  for (const el of elementos) {
    if (el.inicio <= offset && offset < el.fin) mejor = el;
  }
  return mejor;
}

/**
 * Contexto de escritura en una posición, para el autocompletado:
 *  - etiqueta: la etiqueta sin terminar donde está el cursor (o null).
 *  - padre: nombre del elemento abierto que contiene el cursor.
 */
export function contextoEn(texto, offset) {
  const previo = texto.slice(0, offset);
  const etiquetas = escanear(previo);
  const ultima = etiquetas.at(-1);
  const dentro = ultima && !ultima.completa && ultima.fin === offset ? ultima : null;
  const completas = dentro ? etiquetas.slice(0, -1) : etiquetas;

  const pila = [];
  for (const e of completas) {
    if (e.tipo === 'abre') pila.push(e.nombre);
    else if (e.tipo === 'cierra') {
      const pos = pila.lastIndexOf(e.nombre);
      if (pos >= 0) pila.length = pos;
    }
  }
  return { etiqueta: dentro, padre: pila.at(-1) ?? null, pila };
}

/** Posición 1-based (línea, columna) de un offset. */
export function posicionDe(texto, offset) {
  let linea = 1;
  let inicioLinea = 0;
  for (let i = 0; i < offset && i < texto.length; i++) {
    if (texto[i] === '\n') {
      linea++;
      inicioLinea = i + 1;
    }
  }
  return { linea, columna: offset - inicioLinea + 1 };
}
