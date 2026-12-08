"""
Generador: de los objetos del metamodelo al código.

Una plantilla Jinja por metaclase. El generador busca la del tipo que recibe, la
rellena y devuelve el resultado.
"""


from Metamodelo.core import IFMLModel

from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup

from generador.errores import ErrorDeGeneracion
from generador.registro import PLANTILLAS_POR_TIPO

PLANTILLAS = Path(__file__).parent / 'plantillas'

# autoescape evita que un nombre con < o > se cuele como etiqueta en el código generado.
_entorno = Environment(
    loader=FileSystemLoader(PLANTILLAS),
    autoescape=select_autoescape(['html']),
    trim_blocks=True,
    lstrip_blocks=True,
)


def generar(elemento):
    """Devuelve el código de un elemento del metamodelo."""
    nombre = PLANTILLAS_POR_TIPO.get(type(elemento))
    if nombre is None:
        raise ErrorDeGeneracion(f'No hay plantilla para "{type(elemento).__name__}".')
    # Markup marca el resultado como código ya generado, para que al anidar elementos
    # (cuando llegue la contención) Jinja no lo escape de nuevo.
    return Markup(_entorno.get_template(nombre).render(elemento=elemento))



def generar_modelo(modelo):
    """
    IFMLModel -> los archivos del proyecto, como {nombre: codigo}.

    Cada elemento de primer nivel del InteractionFlowModel da un archivo. Su código
    se mete dentro del sobre (documento.html): la plantilla de la metaclase produce
    un fragmento, no una página, porque el mismo fragmento tiene que poder ir anidado
    dentro de otro.

    El nombre del archivo sale del id y no del name, porque el esquema declara el id
    como xs:ID y eso ya garantiza que es único y que tiene forma válida.
    """
    if not isinstance(modelo, IFMLModel):
        raise ErrorDeGeneracion(
            f'Se esperaba un IFMLModel y llegó un "{type(modelo).__name__}".'
        )

    documento = _entorno.get_template('documento.html')
    archivos = {}
    for elemento in modelo.interaction_flow_model.interaction_flow_model_elements:
        # No todo InteractionFlowModelElement es un NamedElement (un InteractionFlow,
        # por ejemplo, no lo es), así que el id es el respaldo.
        titulo = getattr(elemento, 'name', elemento.id)
        archivos[f'{elemento.id}.html'] = str(
            documento.render(titulo=titulo, contenido=generar(elemento))
        )
    return archivos


# Las plantillas pueden llamar a generar() para resolver a sus hijos.
_entorno.globals['generar'] = generar

__all__ = ['ErrorDeGeneracion', 'generar', 'generar_modelo']