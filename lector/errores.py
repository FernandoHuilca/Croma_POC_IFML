"""Errores del lector, uno por capa."""

from errores_capas import ErrorDeCapa


class ErrorDeEstructura(ErrorDeCapa):
    """CAPA 1: la entrada no está bien formada o no respeta el esquema."""

    capa = 1
    nombre_capa = 'XML'


class ErrorDeMetamodelo(ErrorDeCapa):
    """CAPA 2: la entrada es válida como documento, pero no respeta el metamodelo."""

    capa = 2
    nombre_capa = 'Metamodelo'


class FormatoNoSoportado(Exception):
    """No hay validador registrado para ese formato de entrada."""