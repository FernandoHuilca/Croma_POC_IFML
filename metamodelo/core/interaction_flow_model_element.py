"""IFML::Core::InteractionFlowModelElement — sección 8.3.33 de la especificación."""

from dataclasses import dataclass
from .abstracta import abstracta
from .element import Element

@abstracta
@dataclass(frozen=True, kw_only=True)
class InteractionFlowModelElement(Element):
    """
    Clase que generaliza todos los elementos que forman parte de un
    InteractionFlowModel. Abstracta en el estándar.

    No aporta atributos propios. Existe porque es un eslabón real de la jerarquía:
    de aquí cuelgan también InteractionFlow, Parameter y Expression.
    """