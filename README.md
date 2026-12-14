# Croma POC IFML

Prueba de concepto de una transformación **M2T (Model to Text)** que toma un modelo **IFML** escrito en XML y lo convierte en páginas **HTML**.

El proyecto implementa el recorrido completo del backend:

**XML → validación XSD → objetos del metamodelo → plantillas Jinja → HTML generado.**

## Índice

1. [Qué es esta POC](#qué-es-esta-poc)
2. [Flujo de la transformación](#flujo-de-la-transformación)
3. [Estructura del proyecto](#estructura-del-proyecto)
4. [Requisitos](#requisitos)
5. [Instalación y uso](#instalación-y-uso)
6. [Ejemplo de modelo IFML](#ejemplo-de-modelo-ifml)
7. [Resultado generado](#resultado-generado)
8. [Qué subconjunto de IFML está soportado](#qué-subconjunto-de-ifml-está-soportado)
9. [Manejo de errores](#manejo-de-errores)
10. [Cómo agregar una metaclase nueva](#cómo-agregar-una-metaclase-nueva)
11. [Limitaciones actuales](#limitaciones-actuales)
12. [Referencias](#referencias)

## Qué es esta POC

Esta POC enseña cómo se puede pasar de un modelo de interfaz IFML a código HTML sin escribir el HTML a mano.

El modelo de entrada se escribe en XML y se valida contra un esquema XSD. Después, el lector construye objetos Python que representan las metaclases de IFML. Finalmente, el generador busca la plantilla Jinja correspondiente a cada tipo y produce el HTML.

El proyecto incluye el **backend** de la transformación y un **editor visual** en el navegador para construir el modelo IFML arrastrando elementos o escribiendo el XML (ver [Editor visual](#editor-visual)).

## Flujo de la transformación

![Diagrama del flujo de transformación M2T](imagenes/DiagramaFlujoM2T.png)

En la imagen se distinguen el frontend que envía el XML (F), el backend que valida y genera (B) y el resultado HTML (R). En el código, el flujo se divide en estas etapas:

1. **Entrada XML**
   El usuario escribe o envía un documento XML cuya raíz es `IFMLModel`.

2. **Capa 1: validación de estructura**
   `lector/validadores/validador_xml.py` comprueba que el XML esté bien formado, que la raíz sea `IFMLModel` y que el documento respete `esquemas/modelo.xsd`.
   Si algo falla, se lanza `ErrorDeEstructura`.

3. **Capa 2: construcción del metamodelo**
   `lector/constructor.py` convierte el XML en objetos `Nodo` y después en instancias de las metaclases del paquete `metamodelo`.
   En esta etapa se convierten los nombres de camelCase a snake_case, se pasan los valores de texto al tipo declarado y se reparten los hijos en los campos que los admiten.
   Las reglas OCL que dependen del valor de un atributo se comprueban en los `__post_init__` de las metaclases.
   Si algo falla, se lanza `ErrorDeMetamodelo`.

4. **Generación**
   `generador/registro.py` relaciona cada metaclase con su plantilla. `generador.generar()` renderiza el fragmento HTML y `generar_modelo()` lo envuelve en `generador/plantillas/documento.html`.
   Cada elemento de primer nivel del `InteractionFlowModel` produce un archivo HTML independiente.

5. **Salida**
   El resultado es un diccionario `{nombre_archivo: código_html}`. La aplicación Flask muestra ese código y una vista previa en un `iframe`.

## Estructura del proyecto

```text
Croma_POC_IFML/
├── app.py                         # Aplicación Flask de prueba
├── errores_capas.py               # Base común de los errores por capa
├── requirements.txt               # Dependencias del proyecto
├── lector/
│   ├── __init__.py                # Punto de entrada de la lectura
│   ├── nodo.py                    # Representación neutra de un elemento XML
│   ├── constructor.py             # Nodo -> objeto del metamodelo (capa 2)
│   ├── errores.py                 # Errores de estructura y metamodelo
│   └── validadores/
│       ├── __init__.py            # Registro de validadores por formato
│       └── validador_xml.py       # Validación XML/XSD (capa 1)
├── metamodelo/
│   ├── __init__.py                # Registro de etiquetas XML
│   ├── errores.py                 # ErrorDeRestriccion
│   ├── core/                      # Metaclases del núcleo IFML
│   └── extensions/                # Window, Form, Field y SimpleField
├── generador/
│   ├── __init__.py                # Generación con Jinja2
│   ├── registro.py                # Metaclase -> plantilla
│   ├── errores.py                 # ErrorDeGeneracion
│   ├── plantillas/                # Plantillas Jinja
│   └── estaticos/                 # CSS y JS de las páginas generadas
├── esquemas/
│   ├── modelo.xsd                 # Esquema principal
│   ├── core/                      # XSD del núcleo IFML
│   └── extensions/                # XSD de Window, Form y Field
├── templates/
│   └── index.html                 # Página del editor visual
├── static/editor/                 # Editor visual (JS sin build, módulos ES)
│   ├── app.js                     # Orquestador: estado único y sincronización
│   ├── catalogo.js                # Reglas del XSD en el navegador
│   ├── modelo.js                  # XML <-> modelo, validación y edición
│   ├── escaner.js                 # Posiciones de etiquetas en el texto
│   ├── lienzo.js                  # Lienzo central (arrastre, pan, zoom)
│   ├── propiedades.js             # Panel derecho
│   ├── editor_xml.js              # Editor XML (Monaco)
│   └── editor.css
├── imagenes/
│   └── DiagramaFlujoM2T.png       # Diagrama del flujo
└── README.md
```

## Requisitos

- Python 3.11 o superior.
- `pip`.
- Las dependencias de `requirements.txt`:
  - Flask
  - Jinja2
  - lxml
  - MarkupSafe

## Instalación y uso

1. Clona el repositorio y entra en la carpeta:

   ```bash
   git clone https://github.com/FernandoHuilca/Croma_POC_IFML.git
   cd Croma_POC_IFML
   ```

2. Crea y activa un entorno virtual.

   En Windows:

   ```powershell
   python -m venv .venv
   .venv\Scripts\activate
   ```

   En Linux o macOS:

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Instala las dependencias:

   ```bash
   pip install -r requirements.txt
   ```

4. Ejecuta la aplicación:

   ```bash
   python app.py
   ```

5. Abre `http://127.0.0.1:5000` en el navegador.

La primera vez se abre el modelo de ejemplo, que ya incluye `Window`, `Form` y `SimpleField`.

## Editor visual

La página tiene tres zonas que siempre están sincronizadas:

- **Panel izquierdo**: alterna entre *Elementos* y *XML*.
  - *Elementos*: la paleta (`Window`, `Form`, `SimpleField`) para arrastrar al lienzo, o para añadir con un clic dentro de lo seleccionado, y el árbol de la estructura.
  - *XML*: editor [Monaco](https://microsoft.github.io/monaco-editor/) con autocompletado según el contexto (dentro de un `Form` solo sugiere `SimpleField`), cierre automático de etiquetas, renombrado de apertura y cierre a la vez, documentación al pasar el ratón, plegado, formato (`Shift+Alt+F`) y zoom (`Ctrl` + rueda, `Ctrl +/-/0` o los botones).
- **Lienzo central**: las pantallas de primer nivel se colocan libremente y lo que contienen se acomoda solo. Al arrastrar se resalta si el destino es válido o se explica por qué no. Rueda para desplazarse y `Ctrl` + rueda para hacer zoom.
- **Panel derecho**: propiedades del elemento seleccionado. `id` y `name` son obligatorios y se marcan si faltan, se repiten o no son válidos. Los opcionales muestran su valor por defecto y solo se escriben en el XML si se cambian.

Cualquier cambio, se haga donde se haga, actualiza las otras zonas. Si el XML queda inválido mientras se escribe, el lienzo conserva la última versión válida. Todo cambio se puede deshacer con `Ctrl+Z`, porque las ediciones del lienzo se guardan en el historial del XML. El backend vuelve a validar cada cambio con el XSD y el metamodelo (`/api/validar`), y **Generar código** (`Ctrl+Enter`) muestra debajo del lienzo cada archivo con su vista previa (`/api/generar`).

El modelo, las posiciones del lienzo y las preferencias se guardan en el `localStorage` del navegador. Las posiciones no van en el XML porque el XSD no las admite.

> Monaco y las fuentes se cargan desde CDN. Sin conexión, el editor XML pasa a un modo básico (textarea) y el resto sigue funcionando.

> La aplicación se ejecuta con `debug=True` porque es una POC local. No está pensada para producción.

## Ejemplo de modelo IFML

Este es el modelo que carga la aplicación por defecto:

```xml
<IFMLModel id="m1" name="Croma">
  <InteractionFlowModel id="ifm1" name="Interacción">
    <Window id="w1" name="Inicio de sesión">
      <Form id="f1" name="Credenciales">
        <SimpleField id="sf1" name="Usuario"/>
        <SimpleField id="sf2" name="Contraseña"/>
      </Form>
    </Window>
    <Window id="w2" name="Confirmar borrado" isModal="true"/>
  </InteractionFlowModel>
  <DomainModel id="dm1" name="Dominio"/>
</IFMLModel>
```

![Captura del modelo IFML en el frontend](imagenes/ejemplo_xml_front.png)

Cosas que conviene observar:

- `IFMLModel` es la raíz y contiene obligatoriamente un `InteractionFlowModel` y un `DomainModel`.
- `Window` es un `ViewContainer`: puede contener otros elementos de la vista.
- `Form` es un `ViewComponent` y se compone de `ViewComponentPart`.
- `SimpleField` es un `Field` concreto; `Field` es abstracta.
- El `DomainModel` está vacío porque los elementos de dominio todavía no están implementados.

Como hay dos elementos de primer nivel dentro del `InteractionFlowModel`, la transformación genera dos archivos: `w1.html` y `w2.html`.

## Resultado generado

Cada archivo generado es una página HTML completa. El fragmento de la metaclase se inserta dentro de `documento.html`, que añade el `head`, el título y los enlaces al CSS y al JS.

Para el ejemplo anterior, el fragmento de `w1.html` queda parecido a esto:

```html
<div id="w1">
  <form id="f1">
    <label for="sf1">Usuario</label>
    <input type="text" id="sf1" name="Usuario">
    <br>
    <label for="sf2">Contraseña</label>
    <input type="text" id="sf2" name="Contraseña">
    <br>
  </form>
</div>
```

![Captura del HTML generado](imagenes/ejemplo_html_resultado.png)

Las páginas enlazan `/estaticos/croma.css` y `/estaticos/croma.js`. Esos archivos los sirve Flask, así que la vista previa funciona dentro de la aplicación. Si abres un HTML generado fuera del servidor, tendrás que ajustar esas rutas o copiar los estilos y el JavaScript.

## Qué subconjunto de IFML está soportado

| Elemento | Estado | Notas |
|---|---|---|
| `IFMLModel` | Sí | Raíz del documento. |
| `InteractionFlowModel` | Sí | Contiene los elementos de interacción. |
| `DomainModel` | Sí | Se valida, pero todavía no admite elementos de dominio. |
| `Window` | Sí | Se renderiza como `div` o como `dialog` si es modal. |
| `ViewContainer` | Sí | Es la base de `Window`. |
| `ViewElement` | Sí | Metaclase abstracta. |
| `ViewComponent` | Parcial | Se puede leer, pero no tiene plantilla directa. |
| `ViewComponentPart` | Parcial | Se puede leer, pero no tiene plantilla directa. |
| `Form` | Sí | Debe tener al menos un `Field`. |
| `Field` | Abstracta | No se instancia directamente. |
| `SimpleField` | Sí | Se renderiza como `input type="text"`. |
| `SelectionField` | No | Todavía no está implementado. |
| `InteractionFlow` | No | Pendiente. |
| Eventos, parámetros y expresiones | No | Pendientes. |
| `DomainElement` | No | Pendiente. |
| `isNewWindow` | Parcial | Se lee, pero la plantilla actual no lo usa. |
| `isLandmark` | Parcial | Se lee, pero la plantilla actual no lo usa. |

## Manejo de errores

El proyecto separa los errores por capas para saber dónde falló la transformación:

| Capa | Dónde se produce | Qué detecta |
|---|---|---|
| Capa 1 | `lector/validadores/validador_xml.py` | XML mal formado, raíz incorrecta o incumplimiento del XSD. |
| Capa 2 | `lector/constructor.py` y `metamodelo/` | Etiqueta desconocida, atributo no declarado, valor con tipo incorrecto o restricción OCL incumplida. |
| Generación | `generador/` | No existe plantilla para el tipo de elemento. |

Los errores de capa 1 y capa 2 heredan de `ErrorDeCapa`, así que el mensaje indica la capa y el detalle:

```text
ERROR CAPA 1 (XML): La raíz del documento debe ser <IFMLModel> y es <Window>.
ERROR CAPA 2 (Metamodelo): "f1" es un Form y no tiene ningún Field.
```

Si se pide un formato de entrada que no tiene validador registrado, se lanza `FormatoNoSoportado`.

La API (`/api/validar` y `/api/generar`) captura `ErrorDeEstructura`, `ErrorDeMetamodelo` y `ErrorDeGeneracion` y devuelve la capa, el mensaje y las líneas afectadas. El editor marca esas líneas en el XML y muestra el error en el indicador de estado. Además, el editor comprueba en el navegador las mismas reglas (obligatorios, ids, `Form` con al menos un campo, reglas XOR) para avisar mientras se edita.

## Cómo agregar una metaclase nueva

El proyecto está preparado para crecer. Estos son los pasos para agregar, por ejemplo, un `Details`:

1. **Crear la metaclase** en `metamodelo/core/` o `metamodelo/extensions/`:

   ```python
   @dataclass(frozen=True, kw_only=True)
   class Details(ViewComponent):
       """Vista de detalle de una entidad."""
   ```

2. **Añadir su elemento al XSD** en `esquemas/core/` o `esquemas/extensions/`:

   ```xml
   <xs:element name="Details" substitutionGroup="ViewComponent"/>
   ```

3. **Registrar la etiqueta** en `metamodelo/__init__.py`:

   ```python
   TIPOS_POR_ETIQUETA = {
       # ...
       'Details': Details,
   }
   ```

4. **Crear la plantilla** en `generador/plantillas/extensions/details.html`.

5. **Registrar la plantilla** en `generador/registro.py`:

   ```python
   PLANTILLAS_POR_TIPO = {
       # ...
       Details: 'extensions/details.html',
   }
   ```

6. **Probar** con un XML que use la nueva etiqueta.

La idea del registro es que el generador no tenga que cambiar: solo se añade la relación entre el tipo y su plantilla.

## Limitaciones actuales

- Solo está implementado un subconjunto de IFML. No hay flujos de interacción, eventos, parámetros, expresiones ni elementos de dominio.
- No existe `SelectionField` ni otros tipos de campo.
- `isNewWindow` e `isLandmark` se leen, pero las plantillas actuales no los representan en el HTML.
- Las páginas generadas dependen de Flask para cargar `/estaticos/croma.css` y `/estaticos/croma.js`.
- No hay pruebas automatizadas; la verificación se hace desde la interfaz.
- El servidor no guarda los modelos ni los archivos generados; el editor solo los recuerda en el `localStorage` del navegador.
- Si se edita desde el lienzo o el panel, el XML se reescribe con formato propio y se pierden los comentarios que hubiera.
- El servidor se ejecuta en modo `debug`, pensado solo para desarrollo local.
- El XSD valida la estructura, pero las reglas OCL que dependen de valores se comprueban en el metamodelo.

## Referencias

- [OMG IFML Specification](https://www.omg.org/spec/IFML/)
- [Flask](https://flask.palletsprojects.com/)
- [Jinja2](https://jinja.palletsprojects.com/)
- [lxml](https://lxml.de/)
- [XML Schema](https://www.w3.org/TR/xmlschema11-1/)
