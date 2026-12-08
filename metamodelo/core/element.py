"""IFML::Core::Element — sección 8.3.24 de la especificación."""
from .abstracta import abstracta
from dataclasses import dataclass

@abstracta
@dataclass(frozen=True, kw_only=True) #Esta clase es solo para guardar datos
class Element:
    """
    Clase base de todos los elementos de un modelo IFML. Abstracta en el estándar.

    Atributos (8.3.24):
      - id: String [1] — identifica de forma inequívoca a un elemento del modelo.

    Relaciones que todavía no implementamos: annotations [0..*], constraints [0..*].
    """

    id: str