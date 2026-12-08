"""
POC Croma — página local para probar el flujo completo:
XML -> validación con XSD -> objetos del metamodelo -> plantillas Jinja -> HTML generado.
"""

from flask import Flask, render_template, request

from generador import ErrorDeGeneracion, generar_modelo
from lector import leer
from lector.errores import ErrorDeEstructura, ErrorDeMetamodelo,FormatoNoSoportado

app = Flask(__name__)

EJEMPLO = """<IFMLModel id="m1" name="Croma">
  <InteractionFlowModel id="ifm1" name="Interacción">
    <Window id="w1" name="Inicio de sesión"/>
    <Window id="w2" name="Confirmar borrado" isModal="true"/>
  </InteractionFlowModel>
  <DomainModel id="dm1" name="Dominio"/>
</IFMLModel>"""


@app.route('/', methods=['GET', 'POST'])
def inicio():
    modelo = request.form.get('modelo', EJEMPLO)
    archivos = error = None

    if request.method == 'POST':
        try:
            # generar_modelo devuelve {nombre: codigo}. El codigo viene como str y no
            # como Markup: aqui se MUESTRA como texto, asi que Jinja tiene que
            # escaparlo. Si llegara marcado, el HTML generado se inyectaria en esta
            # misma pagina en vez de verse.
            archivos = generar_modelo(leer(modelo))
        except (ErrorDeEstructura, ErrorDeMetamodelo, ErrorDeGeneracion)  as fallo:
            error = str(fallo)

    return render_template('index.html', modelo=modelo, archivos=archivos, error=error)


if __name__ == '__main__':
    app.run(debug=True)