/**
 * Editor de XML del panel izquierdo.
 *
 * Usa Monaco (el editor de VS Code) con un lenguaje propio, "croma-xml", que
 * sabe qué etiquetas y atributos admite cada elemento: autocompletado según el
 * contexto, cierre automático de etiquetas, renombrado en pareja de apertura y
 * cierre, documentación al pasar el ratón, plegado por elemento y zoom.
 * Si Monaco no carga (sin internet), se usa un textarea con lo básico.
 */

import { TIPOS, atributo } from './catalogo.js';
import { analizar, contextoEn, escanear } from './escaner.js';
import { idLibre } from './modelo.js';

const VERSION_MONACO = '0.52.2';
const BASE = `https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/${VERSION_MONACO}/min`;
const LENGUAJE = 'croma-xml';

const TAMANO_BASE = 13;
const TAMANO_MIN = 8;
const TAMANO_MAX = 30;

function cargarMonaco() {
  if (window.monaco) return Promise.resolve(window.monaco);
  return new Promise((resolve, reject) => {
    const limite = setTimeout(() => reject(new Error('Monaco tardó demasiado en cargar.')), 15000);
    const fallo = (e) => {
      clearTimeout(limite);
      reject(e instanceof Error ? e : new Error('No se pudo cargar Monaco.'));
    };
    const script = document.createElement('script');
    script.src = `${BASE}/vs/loader.js`;
    script.onerror = fallo;
    script.onload = () => {
      // Los workers no pueden cargarse directamente desde otro dominio: se usa un
      // pequeño script en data: que importa el worker del CDN.
      const worker = `self.MonacoEnvironment={baseUrl:'${BASE}/'};importScripts('${BASE}/vs/base/worker/workerMain.js');`;
      window.MonacoEnvironment = {
        getWorkerUrl: () => `data:text/javascript;charset=utf-8,${encodeURIComponent(worker)}`,
      };
      window.require.config({ paths: { vs: `${BASE}/vs` } });
      window.require(['vs/editor/editor.main'], () => {
        clearTimeout(limite);
        resolve(window.monaco);
      }, fallo);
    };
    document.head.appendChild(script);
  });
}

// ---------------------------------------------------------------- documentación

function docDeTipo(tipo) {
  const def = TIPOS[tipo];
  if (!def) return null;
  const atributos = def.atributos.map((a) => {
    const regla = a.obligatorio ? 'obligatorio' : `por defecto \`${a.defecto}\``;
    return `- \`${a.nombre}\` (${a.tipo === 'id' ? 'xs:ID' : a.tipo === 'texto' ? 'texto' : 'true/false'}): ${regla}`;
  });
  const hijos = def.hijos.length ? def.hijos.map((h) => `\`<${h}>\``).join(', ') : 'nada';
  return [
    `**<${tipo}>**  \n${def.descripcion}`,
    `**Atributos**\n\n${atributos.join('\n')}`,
    `**Dentro puede ir:** ${hijos}`,
    `_${def.metaclase}_`,
  ].join('\n\n');
}

function docDeAtributo(tipo, nombre) {
  const a = atributo(tipo, nombre);
  if (!a) return `\`${nombre}\` no es un atributo de <${tipo}>.`;
  const regla = a.obligatorio ? 'Obligatorio.' : `Opcional. Por defecto \`${a.defecto}\`.`;
  return `**${nombre}** en <${tipo}>  \n${a.descripcion}\n\n${regla}`;
}

// ---------------------------------------------------------------- snippets

function idsDelTexto(texto) {
  return new Set(escanear(texto).map((e) => e.atrs.id?.valor).filter(Boolean));
}

/** Cuerpo del snippet de un elemento, sin el "<" inicial. */
function snippetDe(tipo, usados) {
  if (tipo === 'IFMLModel') {
    return 'IFMLModel id="${1:m1}" name="${2:Croma}">\n\t<InteractionFlowModel id="${3:ifm1}" name="${4:Interacción}">\n\t\t$0\n\t</InteractionFlowModel>\n\t<DomainModel id="${5:dm1}" name="${6:Dominio}"/>\n</IFMLModel>';
  }
  if (tipo === 'InteractionFlowModel') {
    return 'InteractionFlowModel id="${1:ifm1}" name="${2:Interacción}">\n\t$0\n</InteractionFlowModel>';
  }
  if (tipo === 'DomainModel') return 'DomainModel id="${1:dm1}" name="${2:Dominio}"/>';

  const def = TIPOS[tipo];
  const libres = new Set(usados);
  const id = idLibre(libres, def.prefijo);
  libres.add(id);
  const nombre = `${def.nombreDefecto} ${id.slice(def.prefijo.length)}`;
  if (tipo === 'Window') return `Window id="\${1:${id}}" name="\${2:${nombre}}">\n\t$0\n</Window>`;
  if (tipo === 'Form') {
    const sf = idLibre(libres, 'sf');
    return `Form id="\${1:${id}}" name="\${2:${nombre}}">\n\t<SimpleField id="\${3:${sf}}" name="\${4:Campo ${sf.slice(2)}}"/>$0\n</Form>`;
  }
  return `${tipo} id="\${1:${id}}" name="\${2:${nombre}}"/>`;
}

// ---------------------------------------------------------------- lenguaje

let lenguajeRegistrado = false;

function registrarLenguaje(monaco, formatear) {
  if (lenguajeRegistrado) return;
  lenguajeRegistrado = true;
  const L = monaco.languages;

  L.register({ id: LENGUAJE });
  L.setMonarchTokensProvider(LENGUAJE, {
    tokenizer: {
      root: [
        [/<\?[\s\S]*?\?>/, 'metatag'],
        [/<!--/, 'comment', '@comentario'],
        [/(<\/?)([\w.:-]+)/, ['delimiter', { token: 'tag', next: '@etiqueta' }]],
        [/[<>]/, 'delimiter'],
        [/[^<>]+/, 'text'],
      ],
      etiqueta: [
        [/\s+/, ''],
        [/([\w.:-]+)(\s*=\s*)("[^"]*"|'[^']*')/, ['attribute.name', 'delimiter', 'attribute.value']],
        [/([\w.:-]+)(\s*=\s*)("[^"]*$)/, ['attribute.name', 'delimiter', 'attribute.value']],
        [/[\w.:-]+/, 'attribute.name'],
        [/\/?>/, 'delimiter', '@pop'],
        [/</, { token: 'delimiter', next: '@pop', goBack: 1 }],
        [/./, 'invalid'],
      ],
      comentario: [
        [/-->/, 'comment', '@pop'],
        [/[^-]+/, 'comment'],
        [/./, 'comment'],
      ],
    },
  });

  L.setLanguageConfiguration(LENGUAJE, {
    comments: { blockComment: ['<!--', '-->'] },
    brackets: [['<', '>']],
    autoClosingPairs: [
      { open: '"', close: '"' },
      { open: "'", close: "'" },
      { open: '<!--', close: ' -->' },
    ],
    surroundingPairs: [
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
    wordPattern: /[\w.:-]+/,
    onEnterRules: [
      {
        // Enter entre <X ...> y </X>: abre una línea sangrada en medio.
        beforeText: /<([\w.:-]+)(?:[^/>]|"[^"]*")*>\s*$/,
        afterText: /^\s*<\/[\w.:-]+\s*>/,
        action: { indentAction: L.IndentAction.IndentOutdent },
      },
      {
        beforeText: /<([\w.:-]+)(?:[^/>]|"[^"]*")*[^/]>\s*$/,
        action: { indentAction: L.IndentAction.Indent },
      },
    ],
  });

  L.registerCompletionItemProvider(LENGUAJE, {
    triggerCharacters: ['<', ' ', '"', '/', '\n'],
    provideCompletionItems(model, posicion) {
      const texto = model.getValue();
      const offset = model.getOffsetAt(posicion);
      const ctx = contextoEn(texto, offset);
      const K = L.CompletionItemKind;
      const Regla = L.CompletionItemInsertTextRule.InsertAsSnippet;
      const rangoDesde = (desde) => {
        const p = model.getPositionAt(desde);
        return new monaco.Range(p.lineNumber, p.column, posicion.lineNumber, posicion.column);
      };
      const usados = idsDelTexto(texto);
      const permitidos = ctx.padre ? (TIPOS[ctx.padre]?.hijos ?? []) : ['IFMLModel'];
      const sugerirElementos = (desde, conMenor) =>
        permitidos.map((tipo, i) => ({
          label: conMenor ? `<${tipo}>` : tipo,
          kind: K.Module,
          detail: TIPOS[tipo].metaclase,
          documentation: { value: docDeTipo(tipo) },
          insertText: (conMenor ? '<' : '') + snippetDe(tipo, usados),
          insertTextRules: Regla,
          range: rangoDesde(desde),
          sortText: String(i),
        }));

      const et = ctx.etiqueta;
      if (!et) {
        // Entre etiquetas: elementos completos y el cierre del padre.
        const previo = texto.slice(0, offset).match(/[\w.:-]*$/)[0];
        const sugerencias = sugerirElementos(offset - previo.length, true);
        if (ctx.padre) {
          sugerencias.push({
            label: `</${ctx.padre}>`,
            kind: K.Keyword,
            detail: 'Cerrar la etiqueta abierta',
            insertText: `</${ctx.padre}>`,
            range: rangoDesde(offset - previo.length),
            sortText: '9',
          });
        }
        return { suggestions: sugerencias };
      }

      if (et.tipo === 'cierra') {
        if (!ctx.padre) return { suggestions: [] };
        return {
          suggestions: [{
            label: ctx.padre,
            kind: K.Keyword,
            insertText: `${ctx.padre}>`,
            range: rangoDesde(et.nombreInicio),
          }],
        };
      }

      if (offset <= et.nombreFin) return { suggestions: sugerirElementos(et.nombreInicio, false) };

      const def = TIPOS[et.nombre];
      if (!def) return { suggestions: [] };

      // ¿Dentro del valor de un atributo?
      const enValor = Object.values(et.atrs).find(
        (a) => a.valorInicio != null && offset >= a.valorInicio && (a.valorAbierto || offset < a.fin),
      );
      if (enValor) {
        const a = atributo(et.nombre, enValor.nombre);
        const rango = rangoDesde(enValor.valorInicio);
        if (a?.tipo === 'boolean') {
          return {
            suggestions: ['true', 'false'].map((v) => ({
              label: v,
              kind: K.Value,
              detail: v === String(a.defecto) ? 'valor por defecto' : '',
              insertText: v,
              range: rango,
            })),
          };
        }
        if (a?.tipo === 'id' && def.prefijo) {
          const libre = idLibre(usados, def.prefijo);
          return { suggestions: [{ label: libre, kind: K.Value, detail: 'primer id libre', insertText: libre, range: rango }] };
        }
        return { suggestions: [] };
      }

      const previo = texto.slice(0, offset).match(/[\w.:-]*$/)[0];
      const rango = rangoDesde(offset - previo.length);
      const faltan = def.atributos.filter((a) => !(a.nombre in et.atrs) || offset - previo.length === et.atrs[a.nombre]?.inicio);
      return {
        suggestions: faltan.map((a, i) => {
          let valor = '$1';
          if (a.tipo === 'boolean') valor = `\${1|${a.defecto ? 'false,true' : 'true,false'}|}`;
          if (a.tipo === 'id' && def.prefijo) valor = `\${1:${idLibre(usados, def.prefijo)}}`;
          return {
            label: a.nombre,
            kind: K.Property,
            detail: a.obligatorio ? 'obligatorio' : `por defecto ${a.defecto}`,
            documentation: { value: docDeAtributo(et.nombre, a.nombre) },
            insertText: `${a.nombre}="${valor}"`,
            insertTextRules: Regla,
            range: rango,
            sortText: `${a.obligatorio ? 0 : 1}${i}`,
          };
        }),
      };
    },
  });

  L.registerHoverProvider(LENGUAJE, {
    provideHover(model, posicion) {
      const texto = model.getValue();
      const offset = model.getOffsetAt(posicion);
      const et = escanear(texto).find((e) => e.inicio <= offset && offset < e.fin);
      if (!et) return null;
      const rango = (a, b) => monaco.Range.fromPositions(model.getPositionAt(a), model.getPositionAt(b));
      if (offset >= et.nombreInicio && offset <= et.nombreFin) {
        const doc = docDeTipo(et.nombre);
        return doc
          ? { range: rango(et.nombreInicio, et.nombreFin), contents: [{ value: doc }] }
          : { contents: [{ value: `<${et.nombre}> no es un elemento que Croma conozca.` }] };
      }
      const a = Object.values(et.atrs).find((x) => offset >= x.inicio && offset <= x.inicio + x.nombre.length);
      if (a && TIPOS[et.nombre]) {
        return {
          range: rango(a.inicio, a.inicio + a.nombre.length),
          contents: [{ value: docDeAtributo(et.nombre, a.nombre) }],
        };
      }
      return null;
    },
  });

  L.registerLinkedEditingRangeProvider(LENGUAJE, {
    provideLinkedEditingRanges(model, posicion) {
      const offset = model.getOffsetAt(posicion);
      const { elementos } = analizar(model.getValue());
      const rango = (a, b) => monaco.Range.fromPositions(model.getPositionAt(a), model.getPositionAt(b));
      for (const el of elementos) {
        if (!el.cierra) continue;
        const { abre, cierra } = el;
        const enAbre = offset >= abre.nombreInicio && offset <= abre.nombreFin;
        const enCierra = offset >= cierra.nombreInicio && offset <= cierra.nombreFin;
        if (enAbre || enCierra) {
          return {
            ranges: [rango(abre.nombreInicio, abre.nombreFin), rango(cierra.nombreInicio, cierra.nombreFin)],
            wordPattern: /[\w.:-]+/,
          };
        }
      }
      return null;
    },
  });

  L.registerFoldingRangeProvider(LENGUAJE, {
    provideFoldingRanges(model) {
      const { elementos } = analizar(model.getValue());
      return elementos
        .filter((el) => el.cierra)
        .map((el) => ({
          start: model.getPositionAt(el.inicio).lineNumber,
          end: model.getPositionAt(el.cierra.inicio).lineNumber,
        }))
        .filter((r) => r.end > r.start)
        .map((r) => ({ start: r.start, end: r.end - 1 }));
    },
  });

  L.registerDocumentFormattingEditProvider(LENGUAJE, {
    provideDocumentFormattingEdits(model) {
      const nuevo = formatear(model.getValue());
      if (nuevo == null || nuevo === model.getValue()) return [];
      return [{ range: model.getFullModelRange(), text: nuevo }];
    },
  });
}

function definirTemas(monaco) {
  const reglas = (c) => [
    { token: 'tag', foreground: c.etiqueta },
    { token: 'attribute.name', foreground: c.atributo },
    { token: 'attribute.value', foreground: c.valor },
    { token: 'delimiter', foreground: c.tenue },
    { token: 'metatag', foreground: c.tenue },
    { token: 'comment', foreground: c.tenue, fontStyle: 'italic' },
    { token: 'invalid', foreground: 'd03a3a' },
  ];
  monaco.editor.defineTheme('croma-claro', {
    base: 'vs',
    inherit: true,
    rules: reglas({ etiqueta: '5b21b6', atributo: '0b7a6c', valor: 'b4530a', tenue: '8a8fa3' }),
    colors: {
      'editor.background': '#fcfcfe',
      'editor.lineHighlightBackground': '#f3f2fb',
      'editorLineNumber.foreground': '#b9bccb',
      'editorLineNumber.activeForeground': '#5b21b6',
      'editorIndentGuide.background1': '#e8e8f0',
      'editorIndentGuide.activeBackground1': '#c4b5fd',
      'editor.selectionBackground': '#ddd6fe',
      'editorCursor.foreground': '#6d28d9',
    },
  });
  monaco.editor.defineTheme('croma-oscuro', {
    base: 'vs-dark',
    inherit: true,
    rules: reglas({ etiqueta: 'b9a3ff', atributo: '4fd1bd', valor: 'f2a65a', tenue: '7f859b' }),
    colors: {
      'editor.background': '#171a23',
      'editor.lineHighlightBackground': '#1f2330',
      'editorLineNumber.foreground': '#4a5066',
      'editorLineNumber.activeForeground': '#b9a3ff',
      'editorIndentGuide.background1': '#262a37',
      'editorIndentGuide.activeBackground1': '#5b4a99',
      'editor.selectionBackground': '#3b3270',
      'editorCursor.foreground': '#b9a3ff',
    },
  });
}

// ---------------------------------------------------------------- editor

/**
 * opciones:
 *  - texto: contenido inicial
 *  - alCambiar(texto, { inmediato }): el usuario cambió el texto
 *  - alMoverCursor(offset, texto): el usuario movió el cursor dentro del editor
 *  - formatear(texto) -> texto | null
 *  - oscuro: tema inicial
 *  - tamano: tamaño de letra inicial
 */
export async function crearEditorXml(contenedor, opciones) {
  try {
    const monaco = await cargarMonaco();
    return crearMonaco(monaco, contenedor, opciones);
  } catch (error) {
    console.warn('Editor básico en lugar de Monaco:', error);
    return crearRespaldo(contenedor, opciones);
  }
}

function crearMonaco(monaco, contenedor, opciones) {
  registrarLenguaje(monaco, opciones.formatear);
  definirTemas(monaco);

  let tamano = opciones.tamano ?? TAMANO_BASE;
  let ignorando = false;
  let ajuste = false;
  let minimapa = false;

  const editor = monaco.editor.create(contenedor, {
    value: opciones.texto,
    language: LENGUAJE,
    theme: opciones.oscuro ? 'croma-oscuro' : 'croma-claro',
    automaticLayout: true,
    fontFamily: '"IBM Plex Mono", Consolas, "Courier New", monospace',
    fontSize: tamano,
    lineHeight: Math.round(tamano * 1.6),
    tabSize: 2,
    insertSpaces: true,
    detectIndentation: false,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    linkedEditing: true,
    folding: true,
    foldingStrategy: 'auto',
    showFoldingControls: 'always',
    guides: { indentation: true, highlightActiveIndentation: true },
    renderLineHighlight: 'all',
    stickyScroll: { enabled: true },
    padding: { top: 10, bottom: 10 },
    quickSuggestions: { other: true, comments: false, strings: true },
    suggestOnTriggerCharacters: true,
    tabCompletion: 'on',
    wordBasedSuggestions: 'off',
    fixedOverflowWidgets: true,
    'semanticHighlighting.enabled': false,
  });
  const model = editor.getModel();
  const resaltes = editor.createDecorationsCollection();

  model.onDidChangeContent((e) => {
    if (ignorando) return;
    // Cierre automático: al escribir ">" de una etiqueta de apertura se añade su cierre.
    const cambio = e.changes.length === 1 ? e.changes[0] : null;
    if (cambio && cambio.text === '>' && !e.isUndoing && !e.isRedoing) {
      queueMicrotask(() => cerrarEtiqueta());
    }
    opciones.alCambiar(model.getValue(), { inmediato: e.isUndoing || e.isRedoing });
  });

  function cerrarEtiqueta() {
    const pos = editor.getPosition();
    const offset = model.getOffsetAt(pos);
    const texto = model.getValue();
    if (texto[offset - 1] !== '>') return;
    const ultima = escanear(texto.slice(0, offset)).at(-1);
    if (!ultima || ultima.fin !== offset || ultima.tipo !== 'abre' || !ultima.nombre) return;
    const propio = analizar(texto).elementos.find((el) => el.inicio === ultima.inicio);
    if (propio?.cierra) return;
    editor.executeEdits('cierre-automatico', [{
      range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
      text: `</${ultima.nombre}>`,
    }]);
    editor.setPosition(pos);
  }

  editor.onDidChangeCursorPosition((e) => {
    if (ignorando || !editor.hasTextFocus() || e.source === 'api') return;
    opciones.alMoverCursor?.(model.getOffsetAt(e.position), model.getValue());
  });

  const zoom = (paso) => {
    tamano = paso === 0 ? TAMANO_BASE : Math.min(TAMANO_MAX, Math.max(TAMANO_MIN, tamano + paso));
    editor.updateOptions({ fontSize: tamano, lineHeight: Math.round(tamano * 1.6) });
    opciones.alZoom?.(tamano, Math.round((tamano / TAMANO_BASE) * 100));
    return tamano;
  };

  // Ctrl + rueda y Ctrl +/-/0 cambian el tamaño solo del editor.
  contenedor.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    e.stopPropagation();
    zoom(e.deltaY < 0 ? 1 : -1);
  }, { capture: true, passive: false });
  const { KeyMod, KeyCode } = monaco;
  editor.addCommand(KeyMod.CtrlCmd | KeyCode.Equal, () => zoom(1));
  editor.addCommand(KeyMod.CtrlCmd | KeyCode.NumpadAdd, () => zoom(1));
  editor.addCommand(KeyMod.CtrlCmd | KeyCode.Minus, () => zoom(-1));
  editor.addCommand(KeyMod.CtrlCmd | KeyCode.NumpadSubtract, () => zoom(-1));
  editor.addCommand(KeyMod.CtrlCmd | KeyCode.Digit0, () => zoom(0));

  const rango = (desde, hasta) =>
    monaco.Range.fromPositions(model.getPositionAt(desde), model.getPositionAt(hasta));

  return {
    esMonaco: true,
    tamano: () => tamano,
    obtener: () => model.getValue(),

    /** Cambia el texto como una edición deshacible, tocando solo lo que difiere. */
    establecer(texto) {
      const actual = model.getValue();
      if (actual === texto) return;
      let a = 0;
      while (a < actual.length && a < texto.length && actual[a] === texto[a]) a++;
      let b = 0;
      while (b < actual.length - a && b < texto.length - a && actual[actual.length - 1 - b] === texto[texto.length - 1 - b]) b++;
      ignorando = true;
      try {
        editor.pushUndoStop();
        editor.executeEdits('croma', [{ range: rango(a, actual.length - b), text: texto.slice(a, texto.length - b) }]);
        editor.pushUndoStop();
      } finally {
        ignorando = false;
      }
    },

    /** problemas: [{ severidad, mensaje, desde?, hasta?, linea?, columna? }] */
    marcar(problemas) {
      const S = monaco.MarkerSeverity;
      const marcas = problemas.map((p) => {
        let inicio;
        let fin;
        if (p.desde != null) {
          inicio = model.getPositionAt(p.desde);
          fin = model.getPositionAt(p.hasta ?? p.desde + 1);
        } else {
          const linea = Math.min(Math.max(1, p.linea ?? 1), model.getLineCount());
          const col = p.columna ?? model.getLineFirstNonWhitespaceColumn(linea) ?? 1;
          inicio = { lineNumber: linea, column: Math.max(1, col) };
          fin = { lineNumber: linea, column: model.getLineMaxColumn(linea) };
        }
        return {
          severity: p.severidad === 'aviso' ? S.Warning : S.Error,
          message: p.mensaje,
          startLineNumber: inicio.lineNumber,
          startColumn: inicio.column,
          endLineNumber: fin.lineNumber,
          endColumn: fin.column,
        };
      });
      monaco.editor.setModelMarkers(model, 'croma', marcas);
    },

    /** Sombrea las líneas de un elemento y, si se pide, las hace visibles. */
    resaltar(desde, hasta, revelar) {
      if (desde == null) {
        resaltes.clear();
        return;
      }
      const r = rango(desde, hasta);
      resaltes.set([{
        range: r,
        options: { isWholeLine: true, className: 'xml-resalte', linesDecorationsClassName: 'xml-resalte-borde' },
      }]);
      if (revelar) editor.revealRangeInCenterIfOutsideViewport(r, monaco.editor.ScrollType.Smooth);
    },

    irA(desde) {
      const p = model.getPositionAt(desde);
      editor.setPosition(p);
      editor.revealPositionInCenterIfOutsideViewport(p);
      editor.focus();
    },

    deshacer: () => editor.trigger('croma', 'undo'),
    rehacer: () => editor.trigger('croma', 'redo'),
    zoom,
    alternarAjuste() {
      ajuste = !ajuste;
      editor.updateOptions({ wordWrap: ajuste ? 'on' : 'off' });
      return ajuste;
    },
    alternarMinimapa() {
      minimapa = !minimapa;
      editor.updateOptions({ minimap: { enabled: minimapa, renderCharacters: false } });
      return minimapa;
    },
    plegarTodo: () => editor.trigger('croma', 'editor.foldAll'),
    desplegarTodo: () => editor.trigger('croma', 'editor.unfoldAll'),
    formatear: () => editor.trigger('croma', 'editor.action.formatDocument'),
    tema: (oscuro) => monaco.editor.setTheme(oscuro ? 'croma-oscuro' : 'croma-claro'),
    enfocar: () => editor.focus(),
    tieneFoco: () => editor.hasTextFocus(),
    redimensionar: () => editor.layout(),
  };
}

/** Editor mínimo si no hay Monaco: tabulación con espacios, sangría al pulsar Enter y zoom. */
function crearRespaldo(contenedor, opciones) {
  const area = document.createElement('textarea');
  area.className = 'editor-respaldo';
  area.spellcheck = false;
  area.value = opciones.texto;
  contenedor.appendChild(area);
  let tamano = opciones.tamano ?? TAMANO_BASE;
  const aplicarTamano = () => { area.style.fontSize = `${tamano}px`; };
  aplicarTamano();

  const notificar = (inmediato) => opciones.alCambiar(area.value, { inmediato });
  area.addEventListener('input', () => notificar(false));
  area.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand('insertText', false, '  ');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const inicio = area.value.lastIndexOf('\n', area.selectionStart - 1) + 1;
      const sangria = area.value.slice(inicio).match(/^\s*/)[0];
      const extra = /<[^/!?][^>]*[^/]>\s*$/.test(area.value.slice(inicio, area.selectionStart)) ? '  ' : '';
      document.execCommand('insertText', false, `\n${sangria}${extra}`);
    }
  });

  const zoom = (paso) => {
    tamano = paso === 0 ? TAMANO_BASE : Math.min(TAMANO_MAX, Math.max(TAMANO_MIN, tamano + paso));
    aplicarTamano();
    opciones.alZoom?.(tamano, Math.round((tamano / TAMANO_BASE) * 100));
    return tamano;
  };
  contenedor.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  area.addEventListener('click', () => opciones.alMoverCursor?.(area.selectionStart, area.value));

  return {
    esMonaco: false,
    tamano: () => tamano,
    obtener: () => area.value,
    establecer(texto) {
      if (area.value !== texto) area.value = texto;
    },
    marcar() {},
    resaltar() {},
    irA(desde) {
      area.focus();
      area.setSelectionRange(desde, desde);
    },
    deshacer() { area.focus(); document.execCommand('undo'); notificar(true); },
    rehacer() { area.focus(); document.execCommand('redo'); notificar(true); },
    zoom,
    alternarAjuste() {
      area.classList.toggle('ajustado');
      return area.classList.contains('ajustado');
    },
    alternarMinimapa: () => false,
    plegarTodo() {},
    desplegarTodo() {},
    formatear() {
      const nuevo = opciones.formatear(area.value);
      if (nuevo != null) {
        this.establecer(nuevo);
        notificar(true);
      }
    },
    tema() {},
    enfocar: () => area.focus(),
    tieneFoco: () => document.activeElement === area,
    redimensionar() {},
  };
}
