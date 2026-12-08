"""IFML::Core::ViewContainer — el contenedor de elementos de la interfaz."""

from dataclasses import dataclass, field

from .reglas import verificar_contenido
from .view_element import ViewElement


@dataclass(frozen=True, kw_only=True)
class ViewContainer(ViewElement):
    """
    Elemento de la interfaz que agrupa otros ViewContainer y/o ViewElement.

    Atributos (8.3.54):
      - isDefault: si es true, se muestra al acceder al contenedor que lo encierra.
        Solo es relevante cuando comparte padre con otros ViewContainer y ese padre
        tiene isXOR = true.
      - isLandmark: si es true, es alcanzable directamente desde cualquier ViewElement
        contenido, directa o indirectamente, en el mismo ViewContainer.
      - isXOR: si es true, sus ViewElement contenidos se muestran de uno en uno. Uno de
        los contenedores hijos debe tener isDefault = true.

    Restricciones del estándar que todavía no implementamos (necesitan hijos):
      - xorMustHaveADefaultParent
      - defaultMustHaveXorParent

    Elemento que contiene otros elementos de la vista. En web, lo que se corresponde
    con una página, una región de la página o una ventana.

    Asociación:
      - viewElements [0..*]: los elementos que contiene. Como ViewContainer es a su
        vez un ViewElement, un contenedor puede contener contenedores: de ahí sale la
        jerarquía de la interfaz.
    """

    is_landmark: bool = False
    is_default: bool = False
    is_xor: bool = False
    view_elements: tuple[ViewElement, ...] = field(default=())

    def __post_init__(self):
        verificar_contenido(
            id_padre=self.id, hijos=self.view_elements, padre_es_xor=self.is_xor
        )