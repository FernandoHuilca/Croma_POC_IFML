"""IFML::Core::InteractionFlowModelElement — sección 8.3.33 de la especificación."""

from dataclasses import dataclass

from .abstracta import abstracta
from .element import Element


@abstracta
@dataclass(frozen=True, kw_only=True)
class InteractionFlowModelElement(Element):
    """
    Base de los elementos que forman parte de un InteractionFlowModel.
    Abstracta en IFML.

    No añade atributos; de aquí también cuelgan InteractionFlow, Parameter
    y Expression.
    """