"""IFML::Core::InteractionFlowElement — sección 8.3.30 de la especificación."""

from dataclasses import dataclass
from .abstracta import abstracta
from .interaction_flow_model_element import InteractionFlowModelElement
from .named_element import NamedElement

@abstracta
@dataclass(frozen=True, kw_only=True)
class InteractionFlowElement(InteractionFlowModelElement, NamedElement):
    """
    Piezas del sistema (Actions, Events, ViewElements, ViewComponentParts) que
    participan en los flujos de interacción. Abstracta en el estándar.

    OJO: el estándar le da TRES generalizaciones (InteractionFlowModelElement,
    NamedElement y TemplateableElement), pero el diagrama 8.1.3 solo dibuja la
    primera. Por eso heredamos de dos: es de donde sale el "name" de toda la rama
    visual. TemplateableElement se omite: es el mecanismo de plantillas de IFML,
    que esta prueba de concepto no usa.

    Relaciones que todavía no implementamos: inInteractionFlows [0..*],
    outInteractionFlows [0..*], parameters [0..*].
    """