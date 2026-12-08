"""
Validadores por formato de entrada (CAPA 1).

Cada uno recibe el texto de la entrada y devuelve un Nodo, o lanza ErrorDeEstructura.
Para soportar un formato nuevo se agrega su archivo y una línea en este diccionario.
"""

from .validador_xml import validar_xml

VALIDADORES_POR_FORMATO = {
    'xml': validar_xml,
}

__all__ = ['VALIDADORES_POR_FORMATO', 'validar_xml']