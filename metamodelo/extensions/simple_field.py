"""IFML::Extensions::SimpleField."""

from dataclasses import dataclass

from .field import Field


@dataclass(frozen=True, kw_only=True)
class SimpleField(Field):
    """
    Campo de texto que muestra un valor o recoge lo que escribe el usuario.

    IFML no distingue tipos de campo, así que en HTML todos son input de texto.
    """