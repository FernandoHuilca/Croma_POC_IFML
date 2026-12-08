"""Errores que levanta el metamodelo cuando se viola una regla de la especificación."""


class ErrorDeRestriccion(Exception):
    """Una restricción OCL de la especificación no se cumple."""