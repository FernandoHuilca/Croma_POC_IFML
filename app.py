"""
POC Croma: editor visual del modelo IFML y API de la transformación.
XML -> validación XSD -> objetos del metamodelo -> plantillas Jinja -> HTML.

La página (templates/index.html + static/editor/) mantiene sincronizados el
lienzo, el panel de propiedades y el XML. El backend sigue siendo la fuente de
verdad: valida con el XSD y el metamodelo y genera el código.
"""

import re

from flask import Flask, jsonify, render_template, request, send_from_directory

from generador import ESTATICOS, ErrorDeGeneracion, generar_modelo
from lector import leer
from lector.errores import ErrorDeEstructura, ErrorDeMetamodelo

app = Flask(__name__)

# Modelo que aparece la primera vez que se abre el editor. Incluye las tres
# plantillas implementadas: Window, Form y SimpleField.
EJEMPLO = """<IFMLModel id="m1" name="Croma">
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
</IFMLModel>"""

_LINEA = re.compile(r'(?:línea|line) (\d+)')


def _xml_de_la_peticion():
    datos = request.get_json(silent=True) or {}
    return datos.get('xml', '')


def _respuesta_de_error(fallo):
    """Convierte un error de la transformación en JSON para el editor."""
    capa = getattr(fallo, 'capa', None)
    detalle = getattr(fallo, 'detalle', str(fallo))
    return jsonify(
        ok=False,
        capa=capa,
        mensaje=str(fallo),
        detalle=detalle,
        lineas=sorted({int(n) for n in _LINEA.findall(str(fallo))}),
    )


@app.route('/estaticos/<path:nombre>')
def estaticos(nombre):
    """Sirve el CSS y el JS que usan los HTML generados."""
    return send_from_directory(ESTATICOS, nombre)


@app.get('/')
def inicio():
    return render_template('index.html', ejemplo=EJEMPLO)


@app.post('/api/validar')
def api_validar():
    """Pasa el XML por las dos capas del lector sin generar nada."""
    try:
        leer(_xml_de_la_peticion())
    except (ErrorDeEstructura, ErrorDeMetamodelo) as fallo:
        return _respuesta_de_error(fallo)
    return jsonify(ok=True)


@app.post('/api/generar')
def api_generar():
    """Devuelve {ok, archivos: {nombre: código}} o el error de la capa que falló."""
    try:
        # generar_modelo devuelve str (no Markup): el editor lo muestra como texto.
        archivos = generar_modelo(leer(_xml_de_la_peticion()))
    except (ErrorDeEstructura, ErrorDeMetamodelo, ErrorDeGeneracion) as fallo:
        return _respuesta_de_error(fallo)
    return jsonify(ok=True, archivos=archivos)


if __name__ == '__main__':
    app.run(debug=True)
