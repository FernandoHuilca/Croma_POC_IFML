"""CAPA 1 para XML: valida contra el XSD y entrega Nodos."""

from pathlib import Path

from lxml import etree

from lector.errores import ErrorDeEstructura
from lector.nodo import Nodo


# La raíz de un modelo IFML siempre es IFMLModel (8.3.28). El XSD no puede
# imponerlo porque cualquier elemento global puede ser raíz; además Window
# debe poder sustituir a InteractionFlowModelElement.
RAIZ = 'IFMLModel'


ESQUEMA = Path(__file__).resolve().parents[2] / 'esquemas' / 'modelo.xsd'

# El XML entra de afuera: se desactivan las entidades y la red para evitar los
# ataques clásicos de XML (XXE y la "bomba" de entidades).
_parser = etree.XMLParser(resolve_entities=False, no_network=True, load_dtd=False)
_esquema = etree.XMLSchema(etree.parse(str(ESQUEMA)))


def _a_nodo(elemento):
    """Convierte un elemento de lxml en un Nodo, con sus hijos."""
    hijos = tuple(_a_nodo(h) for h in elemento if isinstance(h.tag, str))
    return Nodo(etiqueta=elemento.tag, atributos=dict(elemento.attrib), hijos=hijos)


def validar_xml(texto):
    """
    Texto XML -> Nodo.

    Lanza ErrorDeEstructura si el XML está mal formado o no respeta el esquema.
    """
    try:
        arbol = etree.fromstring(texto.encode('utf-8'), _parser)
    except etree.XMLSyntaxError as error:
        raise ErrorDeEstructura(f'El XML no está bien formado: {error}') from error

    if arbol.tag != RAIZ:
        raise ErrorDeEstructura(
            f'La raíz del documento debe ser <{RAIZ}> y es <{arbol.tag}>.'
        )

    if not _esquema.validate(arbol):
        detalles = '; '.join(f'línea {e.line}: {e.message}' for e in _esquema.error_log)
        raise ErrorDeEstructura(f'El XML no respeta el esquema XSD. {detalles}') from None

    return _a_nodo(arbol)