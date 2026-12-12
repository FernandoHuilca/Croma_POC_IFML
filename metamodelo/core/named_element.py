"""IFML::Core::NamedElement — sección 8.3.38 de la especificación."""

from dataclasses import dataclass

from .abstracta import abstracta
from .element import Element


@abstracta
@dataclass(frozen=True, kw_only=True)
class NamedElement(Element):
    """
    Elemento que necesita un nombre para identificarlo o usarlo como variable.
    Abstracta en IFML.

    Atributo (8.3.38):
      - name: nombre del elemento.
    """

    name: str