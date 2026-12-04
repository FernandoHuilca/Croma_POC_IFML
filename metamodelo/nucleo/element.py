"""IFML::Core::Element — sección 8.3.24 de la especificación."""

from dataclasses import dataclass


@dataclass(frozen=True, kw_only=True)
class Element:
    """
    Clase base de todos los elementos de un modelo IFML. Abstracta en el estándar.

    Atributos (8.3.24):
      - id: String [1] — identifica de forma inequívoca a un elemento del modelo.
    """

    id: str