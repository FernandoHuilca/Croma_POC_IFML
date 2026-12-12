"""
Validadores por formato de entrada (CAPA 1).

Cada validador recibe el texto y devuelve un Nodo, o lanza ErrorDeEstructura.
Para agregar un formato nuevo, se crea su validador y se registra aquí.
"""

from .validador_xml import validar_xml

VALIDADORES_POR_FORMATO = {
    'xml': validar_xml,
}

__all__ = ['VALIDADORES_POR_FORMATO', 'validar_xml']