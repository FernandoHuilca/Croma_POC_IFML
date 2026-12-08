"""IFML::Core::ViewElement — sección 8.3.55 de la especificación."""

from dataclasses import dataclass

from .interaction_flow_element import InteractionFlowElement
from .abstracta import abstracta 

@abstracta
@dataclass(frozen=True, kw_only=True)
class ViewElement(InteractionFlowElement):
    """
    Elemento de la interfaz que muestra contenido. Se divide en ViewContainer
    (agrupa otros) y ViewComponent (muestra contenido).

    No aporta atributos. Relaciones que todavía no implementamos:
    activationExpression [0..1], viewElementEvents [0..*], viewContainer [0..1].
    """