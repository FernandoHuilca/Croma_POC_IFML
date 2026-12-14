/**
 * Panel derecho: propiedades del elemento seleccionado.
 *
 * Los atributos obligatorios (id y name) van primero y se exigen: si faltan,
 * están repetidos o no son válidos, el campo se marca y explica qué pasa.
 * Los opcionales muestran su valor por defecto; solo se escriben en el XML
 * cuando el usuario los cambia, y se pueden restablecer.
 */

import { TIPOS, leerBooleano } from './catalogo.js';
import { buscar, valorDe } from './modelo.js';

const esc = (t) =>
  String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * opciones: { modelo(), seleccion(), problemas(uid), bloqueado(),
 *   alCambiarAtributo(uid, nombre, valor | undefined), alEliminar(uid), alDuplicar(uid),
 *   alSeleccionar(uid), alAnadirHijo(uid, tipo) }
 */
export function crearPropiedades(panel, opciones) {
  const cuerpo = panel.querySelector('.propiedades-cuerpo');

  function campoTexto(nodo, atr) {
    const valor = nodo.atrs[atr.nombre] ?? '';
    const idCampo = `prop-${nodo.uid}-${atr.nombre}`;
    const ayuda = atr.nombre === 'id' && buscar(opciones.modelo(), nodo.uid)?.padre === null
      ? `<p class="campo-ayuda">También nombra el archivo generado: <code>${esc(valor || '…')}.html</code></p>`
      : '';
    return `
      <div class="campo" data-atributo="${atr.nombre}" data-uid="${nodo.uid}">
        <label for="${idCampo}">${atr.nombre}<span class="requerido" title="Obligatorio">*</span></label>
        <input id="${idCampo}" type="text" value="${esc(valor)}" spellcheck="false" autocomplete="off"
               data-texto="${atr.nombre}" aria-describedby="${idCampo}-error" title="${esc(atr.descripcion)}">
        <p class="campo-error" id="${idCampo}-error" role="alert"></p>
        ${ayuda}
      </div>`;
  }

  function campoBooleano(nodo, atr) {
    const escrito = atr.nombre in nodo.atrs;
    const valor = valorDe(nodo, atr);
    const idCampo = `prop-${nodo.uid}-${atr.nombre}`;
    const estado = escrito
      ? `<button type="button" class="restablecer" data-restablecer="${atr.nombre}" title="Quitar el atributo del XML y usar el valor por defecto">Restablecer</button>`
      : `<span class="por-defecto">por defecto</span>`;
    return `
      <div class="campo campo-booleano${escrito ? ' cambiado' : ''}" data-atributo="${atr.nombre}" data-uid="${nodo.uid}">
        <div class="booleano-fila">
          <label for="${idCampo}" class="booleano-nombre">${atr.nombre}</label>
          ${estado}
          <label class="interruptor">
            <input id="${idCampo}" type="checkbox" role="switch" data-booleano="${atr.nombre}" ${valor ? 'checked' : ''}>
            <span class="interruptor-pista" aria-hidden="true"></span>
          </label>
        </div>
        <p class="campo-descripcion">${esc(atr.descripcion)}</p>
        <p class="campo-error" role="alert"></p>
      </div>`;
  }

  function seccionAtributos(nodo) {
    const def = TIPOS[nodo.tipo];
    const obligatorios = def.atributos.filter((a) => a.obligatorio);
    const opcionales = def.atributos.filter((a) => !a.obligatorio);
    const desconocidos = Object.keys(nodo.atrs).filter((k) => !def.atributos.some((a) => a.nombre === k));
    return `
      <section class="prop-seccion">
        <h3>Obligatorios</h3>
        ${obligatorios.map((a) => campoTexto(nodo, a)).join('')}
      </section>
      ${opcionales.length ? `
      <section class="prop-seccion">
        <h3>Opcionales</h3>
        ${opcionales.map((a) => campoBooleano(nodo, a)).join('')}
      </section>` : ''}
      ${desconocidos.length ? `
      <section class="prop-seccion">
        <h3>No reconocidos</h3>
        ${desconocidos.map((k) => `
          <div class="campo campo-desconocido" data-atributo="${esc(k)}" data-uid="${nodo.uid}">
            <div class="booleano-fila">
              <code>${esc(k)}="${esc(nodo.atrs[k])}"</code>
              <button type="button" class="restablecer" data-restablecer="${esc(k)}">Quitar</button>
            </div>
            <p class="campo-error" role="alert"></p>
          </div>`).join('')}
      </section>` : ''}`;
  }

  function seccionContenido(nodo, padre) {
    const def = TIPOS[nodo.tipo];
    const ubicacion = padre
      ? `<button type="button" class="enlace-nodo" data-ir="${padre.uid}">
           <span class="glifo glifo-${padre.tipo.toLowerCase()}"></span>${esc(padre.atrs.name || padre.atrs.id || padre.tipo)}
         </button>`
      : '<span class="tenue">el lienzo (genera su propio archivo)</span>';
    const hijos = nodo.hijos.map((h) => `
      <li><button type="button" class="enlace-nodo" data-ir="${h.uid}">
        <span class="glifo glifo-${h.tipo.toLowerCase()}"></span>${esc(h.atrs.name || h.atrs.id || h.tipo)}
        <span class="tenue">${esc(h.tipo)}</span>
      </button></li>`).join('');
    const anadir = def.hijos.map((t) => `
      <button type="button" class="boton-suave" data-anadir="${t}">
        <span class="glifo glifo-${t.toLowerCase()}"></span>Añadir ${t}
      </button>`).join('');
    return `
      <section class="prop-seccion">
        <h3>Estructura</h3>
        <p class="ubicacion">Está dentro de ${ubicacion}</p>
        ${def.hijos.length ? `
          ${hijos ? `<ul class="lista-hijos">${hijos}</ul>` : '<p class="tenue">Todavía no contiene nada.</p>'}
          <div class="acciones-anadir">${anadir}</div>` : ''}
      </section>`;
  }

  function renderElemento(nodo, padre) {
    const def = TIPOS[nodo.tipo];
    return `
      <header class="prop-cabecera">
        <span class="glifo-grande glifo-${nodo.tipo.toLowerCase()}" aria-hidden="true"></span>
        <div>
          <p class="prop-tipo">«${nodo.tipo}»</p>
          <h2 class="prop-nombre" data-nombre-vivo>${esc(nodo.atrs.name || nodo.atrs.id || 'Sin nombre')}</h2>
        </div>
      </header>
      <p class="prop-descripcion">${esc(def.descripcion)}</p>
      <div class="prop-problemas" data-problemas-generales></div>
      <fieldset class="prop-campos">
        ${seccionAtributos(nodo)}
        ${seccionContenido(nodo, padre)}
        <div class="prop-acciones">
          <button type="button" class="boton-suave" data-accion="duplicar" title="Ctrl+D">Duplicar</button>
          <button type="button" class="boton-peligro" data-accion="eliminar" title="Supr">Eliminar</button>
        </div>
      </fieldset>
      <p class="prop-metaclase">${esc(def.metaclase)}</p>`;
  }

  function renderModelo(modelo) {
    const bloque = (nodo, titulo) => `
      <section class="prop-seccion">
        <h3>${titulo} <span class="tenue">«${nodo.tipo}»</span></h3>
        ${TIPOS[nodo.tipo].atributos.map((a) => campoTexto(nodo, a)).join('')}
      </section>`;
    const total = (() => {
      let n = 0;
      const contar = (l) => l.forEach((x) => { n++; contar(x.hijos); });
      contar(modelo.elementos);
      return n;
    })();
    return `
      <header class="prop-cabecera">
        <span class="glifo-grande glifo-modelo" aria-hidden="true"></span>
        <div>
          <p class="prop-tipo">«IFMLModel»</p>
          <h2 class="prop-nombre" data-nombre-vivo>${esc(modelo.raiz.atrs.name || 'Modelo')}</h2>
        </div>
      </header>
      <p class="prop-descripcion">
        ${modelo.elementos.length} ${modelo.elementos.length === 1 ? 'pantalla' : 'pantallas'} de primer nivel,
        ${total} ${total === 1 ? 'elemento' : 'elementos'} en total. Selecciona algo en el lienzo para editarlo.
      </p>
      <div class="prop-problemas" data-problemas-generales></div>
      <fieldset class="prop-campos">
        ${bloque(modelo.raiz, 'Modelo')}
        ${bloque(modelo.ifm, 'Interacción')}
        ${bloque(modelo.dm, 'Dominio')}
      </fieldset>`;
  }

  let uidMostrado = undefined;

  function render() {
    const modelo = opciones.modelo();
    const uid = opciones.seleccion();
    const hallado = uid ? buscar(modelo, uid) : null;
    const foco = document.activeElement;
    const enfocado = panel.contains(foco) && foco.dataset.texto
      ? { atr: foco.dataset.texto, uid: foco.closest('[data-uid]')?.dataset.uid, inicio: foco.selectionStart, fin: foco.selectionEnd }
      : null;

    cuerpo.innerHTML = hallado && hallado.padre !== undefined
      ? renderElemento(hallado.nodo, hallado.padre)
      : renderModelo(modelo);
    uidMostrado = hallado?.nodo.uid ?? null;
    cuerpo.querySelector('.prop-campos').disabled = opciones.bloqueado();
    actualizarProblemas();

    // Si se estaba escribiendo en un campo (p. ej. al deshacer), el foco no se pierde.
    if (enfocado) {
      const input = cuerpo.querySelector(`[data-uid="${CSS.escape(enfocado.uid ?? '')}"] [data-texto="${enfocado.atr}"]`);
      if (input) {
        input.focus();
        input.setSelectionRange(enfocado.inicio, enfocado.fin);
      }
    }
  }

  /** Refresca errores y textos sin reconstruir el panel (para no perder el foco al escribir). */
  function actualizarProblemas() {
    const modelo = opciones.modelo();
    for (const campo of cuerpo.querySelectorAll('.campo[data-atributo]')) {
      const lista = opciones.problemas(campo.dataset.uid).filter((p) => p.atributo === campo.dataset.atributo);
      const error = campo.querySelector('.campo-error');
      const primero = lista.find((p) => p.severidad === 'error') ?? lista[0];
      error.textContent = primero?.mensaje ?? '';
      campo.classList.toggle('invalido', primero?.severidad === 'error');
      campo.classList.toggle('con-aviso', primero?.severidad === 'aviso');
      campo.querySelector('input')?.setAttribute('aria-invalid', String(primero?.severidad === 'error'));
    }

    const generales = cuerpo.querySelector('[data-problemas-generales]');
    const uids = uidMostrado ? [uidMostrado] : [];
    const lista = uids.flatMap((u) => opciones.problemas(u)).filter((p) => !p.atributo);
    generales.innerHTML = lista.map((p) => `<p class="aviso-${p.severidad}">${esc(p.mensaje)}</p>`).join('');

    const nodo = uidMostrado ? buscar(modelo, uidMostrado)?.nodo : modelo.raiz;
    const titulo = cuerpo.querySelector('[data-nombre-vivo]');
    if (nodo && titulo) titulo.textContent = nodo.atrs.name || nodo.atrs.id || 'Sin nombre';
    const ayuda = cuerpo.querySelector('.campo-ayuda code');
    if (ayuda && nodo) ayuda.textContent = `${nodo.atrs.id || '…'}.html`;
  }

  cuerpo.addEventListener('input', (e) => {
    const atr = e.target.dataset.texto;
    if (!atr) return;
    const uid = e.target.closest('[data-uid]').dataset.uid;
    opciones.alCambiarAtributo(uid, atr, e.target.value);
  });

  cuerpo.addEventListener('change', (e) => {
    const atr = e.target.dataset.booleano;
    if (!atr) return;
    const uid = e.target.closest('[data-uid]').dataset.uid;
    const nodo = buscar(opciones.modelo(), uid).nodo;
    const def = TIPOS[nodo.tipo].atributos.find((a) => a.nombre === atr);
    const valor = e.target.checked;
    // Volver al valor por defecto quita el atributo del XML, salvo que ya estuviera escrito.
    const escrito = atr in nodo.atrs && leerBooleano(nodo.atrs[atr]) !== undefined;
    opciones.alCambiarAtributo(uid, atr, valor === def.defecto && !escrito ? undefined : String(valor));
  });

  cuerpo.addEventListener('click', (e) => {
    const boton = e.target.closest('button');
    if (!boton) return;
    const uid = opciones.seleccion();
    if (boton.dataset.restablecer) {
      const campoUid = boton.closest('[data-uid]').dataset.uid;
      opciones.alCambiarAtributo(campoUid, boton.dataset.restablecer, undefined);
    } else if (boton.dataset.ir) {
      opciones.alSeleccionar(boton.dataset.ir, { mostrar: true });
    } else if (boton.dataset.anadir) {
      opciones.alAnadirHijo(uid, boton.dataset.anadir);
    } else if (boton.dataset.accion === 'eliminar') {
      opciones.alEliminar(uid);
    } else if (boton.dataset.accion === 'duplicar') {
      opciones.alDuplicar(uid);
    }
  });

  return {
    render,
    actualizarProblemas,
    /** Enfoca el name (doble clic en el lienzo) o el primer campo con error. */
    enfocar(atributo = 'name') {
      const input = cuerpo.querySelector(`[data-texto="${atributo}"]`);
      input?.focus();
      input?.select();
    },
  };
}
