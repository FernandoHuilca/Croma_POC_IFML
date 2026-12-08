"""IFML::Core::NamedElement — sección 8.3.38 de la especificación."""

from dataclasses import dataclass
from .abstracta import abstracta
from .element import Element

@abstracta
@dataclass(frozen=True, kw_only=True)
class NamedElement(Element):
    """
    Un Element que necesita un nombre para reconocerlo en los diagramas o para
    manejarlo como una variable con nombre. Abstracta en el estándar.

    Atributos (8.3.38):
      - name: String [1] — nombre del elemento.
    """

    name: str