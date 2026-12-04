"""IFML::Core::InteractionFlowElement — sección 8.3.30 de la especificación."""

from dataclasses import dataclass

from .interaction_flow_model_element import InteractionFlowModelElement
from .named_element import NamedElement


@dataclass(frozen=True, kw_only=True)
class InteractionFlowElement(InteractionFlowModelElement, NamedElement):
    """
    Piezas del sistema que participan en los flujos de interacción. Abstracta en el estándar.

    OJO: el estándar le da TRES generalizaciones (InteractionFlowModelElement,
    NamedElement y TemplateableElement), pero el diagrama 8.1.3 solo dibuja la primera.
    Por eso heredamos de dos aquí: es de donde sale el "name" de toda la rama visual.
    TemplateableElement se omite: es para modularización, que Croma no usa.

    No aporta atributos. Sus asociaciones (inInteractionFlows, outInteractionFlows,
    parameters) llegarán cuando modelemos las flechas de navegación.
    """