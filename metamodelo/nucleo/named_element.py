"""IFML::Core::NamedElement — sección 8.3.38 de la especificación."""

from dataclasses import dataclass

from .element import Element


@dataclass(frozen=True, kw_only=True)
class NamedElement(Element):
    """
    Un Element que necesita un nombre para identificarlo visualmente. Abstracta en el estándar.

    Atributos (8.3.38):
      - name: String [1] — nombre del elemento.
    """

    name: str