"""IFML::Core::ViewContainer — el contenedor de elementos de la interfaz."""

from dataclasses import dataclass, field

from .reglas import verificar_contenido
from .view_element import ViewElement


@dataclass(frozen=True, kw_only=True)
class ViewContainer(ViewElement):
    """
    Elemento de la interfaz que agrupa otros ViewContainer y ViewElement.

    Atributos (8.3.54):
      - isDefault: se muestra al entrar en el contenedor padre. Solo tiene
        sentido si el padre es XOR.
      - isLandmark: se puede alcanzar directamente desde cualquier elemento
        del mismo contenedor.
      - isXOR: muestra uno solo de sus hijos a la vez. Debe haber exactamente
        un ViewContainer hijo con isDefault.

    Asociación:
      - viewElements [0..*]: elementos contenidos.

    Las restricciones xorMustHaveADefaultParent y defaultMustHaveXorParent
    se comprueban en __post_init__ mediante reglas.py.
    """

    is_landmark: bool = False
    is_default: bool = False
    is_xor: bool = False
    view_elements: tuple[ViewElement, ...] = field(default=())

    def __post_init__(self):
        verificar_contenido(
            id_padre=self.id, hijos=self.view_elements, padre_es_xor=self.is_xor
        )