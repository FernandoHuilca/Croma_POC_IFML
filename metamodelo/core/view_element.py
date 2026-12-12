"""IFML::Core::ViewElement — sección 8.3.55 de la especificación."""

from dataclasses import dataclass

from .abstracta import abstracta
from .interaction_flow_element import InteractionFlowElement


@abstracta
@dataclass(frozen=True, kw_only=True)
class ViewElement(InteractionFlowElement):
    """
    Elemento de la interfaz que muestra contenido.

    Se divide en ViewContainer (agrupa elementos) y ViewComponent (muestra
    contenido). Pendiente: activationExpression, viewElementEvents y
    viewContainer.
    """