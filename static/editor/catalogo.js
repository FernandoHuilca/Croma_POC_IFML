/**
 * Catálogo de metaclases que entiende el editor.
 *
 * Es el reflejo en el navegador de esquemas/*.xsd: qué atributos tiene cada
 * etiqueta, cuáles son obligatorios, sus valores por defecto y qué puede ir
 * dentro de qué. El backend vuelve a validar todo con el XSD real; esto solo
 * sirve para dar respuesta inmediata mientras se edita.
 */

const ID = {
  nombre: 'id',
  tipo: 'id',
  obligatorio: true,
  descripcion: 'Identificador único en todo el modelo (xs:ID). Empieza por una letra o "_" y no lleva espacios. También da nombre al archivo generado.',
};

const NAME = {
  nombre: 'name',
  tipo: 'texto',
  obligatorio: true,
  descripcion: 'Nombre visible del elemento. Se usa como título o etiqueta en el HTML generado.',
};

const VIEW_CONTAINER = [
  {
    nombre: 'isXOR',
    tipo: 'boolean',
    defecto: false,
    descripcion: 'Solo uno de sus hijos se ve a la vez. Se genera como pestañas, una por hijo.',
  },
  {
    nombre: 'isDefault',
    tipo: 'boolean',
    defecto: false,
    descripcion: 'Es el hijo que se muestra primero cuando su contenedor padre es XOR.',
  },
  {
    nombre: 'isLandmark',
    tipo: 'boolean',
    defecto: false,
    descripcion: 'Se puede alcanzar desde cualquier otro contenedor (por ejemplo, desde un menú global). Todavía no cambia el HTML.',
  },
];

export const TIPOS = {
  IFMLModel: {
    titulo: 'Modelo IFML',
    descripcion: 'Raíz del documento. Contiene exactamente un InteractionFlowModel y un DomainModel, en ese orden.',
    metaclase: 'IFML::Core::IFMLModel',
    atributos: [ID, NAME],
    hijos: ['InteractionFlowModel', 'DomainModel'],
    estructural: true,
  },
  InteractionFlowModel: {
    titulo: 'Interacción',
    descripcion: 'Agrupa los elementos de la interfaz. Cada hijo directo genera su propio archivo HTML.',
    metaclase: 'IFML::Core::InteractionFlowModel',
    atributos: [ID, NAME],
    hijos: ['Window', 'Form'],
    estructural: true,
  },
  DomainModel: {
    titulo: 'Dominio',
    descripcion: 'Modelo de datos. Por ahora va vacío: los elementos de dominio aún no están implementados.',
    metaclase: 'IFML::Core::DomainModel',
    atributos: [ID, NAME],
    hijos: [],
    estructural: true,
  },
  Window: {
    titulo: 'Window',
    nombreDefecto: 'Ventana',
    prefijo: 'w',
    descripcion: 'Una pantalla o ventana. Puede contener Forms y otras Windows.',
    metaclase: 'IFML::Extensions::Window (ViewContainer)',
    atributos: [
      ID,
      NAME,
      {
        nombre: 'isModal',
        tipo: 'boolean',
        defecto: false,
        descripcion: 'Se muestra encima del resto y bloquea lo de atrás. Se genera como <dialog>.',
      },
      {
        nombre: 'isNewWindow',
        tipo: 'boolean',
        defecto: false,
        descripcion: 'Se abre en una ventana nueva del navegador. Todavía no cambia el HTML.',
      },
      ...VIEW_CONTAINER,
    ],
    hijos: ['Window', 'Form'],
  },
  Form: {
    titulo: 'Form',
    nombreDefecto: 'Formulario',
    prefijo: 'f',
    descripcion: 'Formulario de entrada. Necesita al menos un SimpleField.',
    metaclase: 'IFML::Extensions::Form (ViewComponent)',
    atributos: [ID, NAME],
    hijos: ['SimpleField'],
    minimoHijos: 1,
  },
  SimpleField: {
    titulo: 'SimpleField',
    nombreDefecto: 'Campo',
    prefijo: 'sf',
    descripcion: 'Campo de texto que muestra un valor o recoge lo que escribe el usuario. Solo puede ir dentro de un Form.',
    metaclase: 'IFML::Extensions::SimpleField (Field)',
    atributos: [ID, NAME],
    hijos: [],
  },
};

/** Elementos que aparecen en la paleta, en este orden. */
export const ARRASTRABLES = ['Window', 'Form', 'SimpleField'];

/** Qué se puede soltar directamente en el lienzo (hijos del InteractionFlowModel). */
export const HIJOS_DEL_LIENZO = TIPOS.InteractionFlowModel.hijos;

export function atributo(tipo, nombre) {
  return TIPOS[tipo]?.atributos.find((a) => a.nombre === nombre);
}

/** tipoPadre null = el lienzo (InteractionFlowModel). */
export function puedeContener(tipoPadre, tipoHijo) {
  const hijos = tipoPadre ? TIPOS[tipoPadre]?.hijos : HIJOS_DEL_LIENZO;
  return Boolean(hijos?.includes(tipoHijo));
}

export function esContenedor(tipo) {
  return !TIPOS[tipo]?.estructural && TIPOS[tipo]?.hijos.length > 0;
}

/** Explica por qué un elemento no cabe en un sitio, en palabras del usuario. */
export function motivoRechazo(tipoPadre, tipoHijo) {
  if (tipoHijo === 'SimpleField') return 'Un SimpleField solo puede ir dentro de un Form.';
  if (tipoPadre === 'Form') return 'Un Form solo admite SimpleFields.';
  if (tipoPadre === 'SimpleField') return 'Un SimpleField no puede contener nada.';
  return `${tipoHijo} no puede ir aquí.`;
}

const BOOLEANOS = { true: true, false: false, 1: true, 0: false };

/** Lee un xs:boolean. Devuelve undefined si el texto no es válido. */
export function leerBooleano(texto) {
  return BOOLEANOS[String(texto).trim()];
}

/** xs:ID = NCName: letra o "_" al principio; luego letras, dígitos, ".", "-" o "_". */
export const PATRON_ID = /^[\p{L}_][\p{L}\p{N}_.\-]*$/u;
