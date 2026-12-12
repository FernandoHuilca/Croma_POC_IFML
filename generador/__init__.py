"""
Generador: convierte objetos del metamodelo en código.

Cada metaclase instanciable tiene una plantilla Jinja. El generador busca la
plantilla del tipo recibido, la renderiza y devuelve el resultado.
"""

from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup

from generador.errores import ErrorDeGeneracion
from generador.registro import PLANTILLAS_POR_TIPO
from metamodelo.core import IFMLModel

PLANTILLAS = Path(__file__).parent / 'plantillas'
ESTATICOS = Path(__file__).parent / 'estaticos'

# autoescape evita que un nombre con < o > se interprete como HTML.
_entorno = Environment(
    loader=FileSystemLoader(PLANTILLAS),
    autoescape=select_autoescape(['html']),
    trim_blocks=True,
    lstrip_blocks=True,
)


def generar(elemento):
    """Devuelve el código HTML de un elemento del metamodelo."""
    nombre = PLANTILLAS_POR_TIPO.get(type(elemento))
    if nombre is None:
        raise ErrorDeGeneracion(f'No hay plantilla para "{type(elemento).__name__}".')
    # Markup indica que el resultado ya es HTML generado. Así, al anidar
    # elementos, Jinja no lo vuelve a escapar.
    return Markup(_entorno.get_template(nombre).render(elemento=elemento))


def generar_modelo(modelo):
    """
    IFMLModel -> {nombre_archivo: código_html}.

    Cada elemento de primer nivel del InteractionFlowModel genera un archivo.
    La plantilla de la metaclase produce un fragmento; documento.html lo envuelve
    en una página completa.

    El nombre del archivo usa el id porque el XSD lo declara como xs:ID, lo que
    garantiza que sea único y válido como nombre.
    """
    if not isinstance(modelo, IFMLModel):
        raise ErrorDeGeneracion(
            f'Se esperaba un IFMLModel y llegó un "{type(modelo).__name__}".'
        )

    documento = _entorno.get_template('documento.html')
    archivos = {}
    for elemento in modelo.interaction_flow_model.interaction_flow_model_elements:
        # No todos los InteractionFlowModelElement tienen name; el id siempre existe.
        titulo = getattr(elemento, 'name', elemento.id)
        archivos[f'{elemento.id}.html'] = str(
            documento.render(titulo=titulo, contenido=generar(elemento))
        )
    return archivos


# Las plantillas pueden llamar a generar() para resolver a sus hijos.
_entorno.globals['generar'] = generar

__all__ = ['ErrorDeGeneracion', 'generar', 'generar_modelo']