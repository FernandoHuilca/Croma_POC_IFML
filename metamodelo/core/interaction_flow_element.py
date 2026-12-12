"""IFML::Core::InteractionFlowElement — sección 8.3.30 de la especificación."""

from dataclasses import dataclass

from .abstracta import abstracta
from .interaction_flow_model_element import InteractionFlowModelElement
from .named_element import NamedElement


@abstracta
@dataclass(frozen=True, kw_only=True)
class InteractionFlowElement(InteractionFlowModelElement, NamedElement):
    """
    Elemento que participa en un flujo de interacción: acciones, eventos,
    ViewElements y ViewComponentParts. Abstracta en IFML.

    El estándar le da tres generalizaciones, pero aquí solo se implementan
    InteractionFlowModelElement y NamedElement. TemplateableElement se omite
    porque esta POC no usa el mecanismo de plantillas de IFML.

    Pendiente: inInteractionFlows, outInteractionFlows y parameters.
    """