"""
POC Croma: página local para probar el flujo completo.
XML -> validación XSD -> objetos del metamodelo -> plantillas Jinja -> HTML.
"""

from flask import Flask, render_template, request, send_from_directory

from generador import ESTATICOS, ErrorDeGeneracion, generar_modelo
from lector import leer
from lector.errores import ErrorDeEstructura, ErrorDeMetamodelo

app = Flask(__name__)

# Modelo que aparece al abrir la página. Incluye las tres plantillas
# implementadas: Window, Form y SimpleField.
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


@app.route('/estaticos/<path:nombre>')
def estaticos(nombre):
    """Sirve el CSS y el JS que usan los HTML generados."""
    return send_from_directory(ESTATICOS, nombre)


@app.route('/', methods=['GET', 'POST'])
def inicio():
    modelo = request.form.get('modelo', EJEMPLO)
    archivos = error = None

    if request.method == 'POST':
        try:
            # generar_modelo devuelve {nombre: código}. Aquí el código se muestra
            # como texto, así que debe seguir siendo un str: si fuera Markup, Jinja
            # lo inyectaría en la página en lugar de escaparlo.
            archivos = generar_modelo(leer(modelo))
        except (ErrorDeEstructura, ErrorDeMetamodelo, ErrorDeGeneracion) as fallo:
            error = str(fallo)

    return render_template('index.html', modelo=modelo, archivos=archivos, error=error)


if __name__ == '__main__':
    app.run(debug=True)