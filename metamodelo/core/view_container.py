"""IFML::Core::ViewContainer — sección 8.3.54 de la especificación."""

from dataclasses import dataclass

from .view_element import ViewElement

from .abstracta import abstracta
@abstracta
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

    Relaciones que todavía no implementamos: viewElements [0..*], actions [0..*].
    """

    is_landmark: bool = False
    is_default: bool = False
    is_xor: bool = False