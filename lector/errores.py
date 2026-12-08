"""Errores del lector, uno por capa."""


class ErrorDeEstructura(Exception):
    """CAPA 1: la entrada no está bien formada o no respeta el esquema."""


class ErrorDeMetamodelo(Exception):
    """CAPA 2: la entrada es válida como documento, pero no respeta el metamodelo."""


class FormatoNoSoportado(Exception):
    """No hay validador registrado para ese formato de entrada."""