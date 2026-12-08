"""
Lector: de la entrada a los objetos del metamodelo, en dos capas.

  1. Estructura  -> el validador del formato dice si la entrada está bien armada.
  2. Metamodelo  -> el constructor dice si respeta las reglas del metamodelo.
"""

from lector.constructor import construir
from lector.errores import ErrorDeEstructura, ErrorDeMetamodelo, FormatoNoSoportado
from lector.validadores import VALIDADORES_POR_FORMATO

FORMATO_POR_DEFECTO = 'xml'


def leer(texto, formato=FORMATO_POR_DEFECTO):
    """Texto de entrada -> objeto del metamodelo, pasando por las dos capas."""
    validar = VALIDADORES_POR_FORMATO.get(formato)
    if validar is None:
        disponibles = ', '.join(sorted(VALIDADORES_POR_FORMATO))
        raise FormatoNoSoportado(f'No hay validador para "{formato}". Disponibles: {disponibles}.')
    return construir(validar(texto))


__all__ = ['ErrorDeEstructura', 'ErrorDeMetamodelo', 'FormatoNoSoportado', 'construir', 'leer']