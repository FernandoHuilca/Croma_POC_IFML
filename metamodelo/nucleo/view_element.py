"""IFML::Core::ViewElement — sección 8.3.55 de la especificación."""

from dataclasses import dataclass

from .interaction_flow_element import InteractionFlowElement


@dataclass(frozen=True, kw_only=True)
class ViewElement(InteractionFlowElement):
    """
    Elemento de la interfaz que muestra contenido. Concreta en el estándar, pero en la
    práctica se usan sus hijos: ViewContainer y ViewComponent.

    No aporta atributos. Sus asociaciones (activationExpression, viewElementEvents,
    viewContainer) llegarán más adelante.
    """