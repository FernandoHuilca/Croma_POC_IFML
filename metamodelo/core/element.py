"""IFML::Core::Element — sección 8.3.24 de la especificación."""

from dataclasses import dataclass

from .abstracta import abstracta


@abstracta
@dataclass(frozen=True, kw_only=True)
class Element:
    """
    Base de todos los elementos del modelo. Abstracta en IFML.

    Atributo (8.3.24):
      - id: identifica el elemento dentro del modelo.

    Pendiente: annotations [0..*] y constraints [0..*].
    """

    id: str