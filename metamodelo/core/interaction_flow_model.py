"""IFML::Core::InteractionFlowModel — sección 8.3.32 de la especificación."""

from dataclasses import dataclass, field

from .interaction_flow_model_element import InteractionFlowModelElement
from .named_element import NamedElement


@dataclass(frozen=True, kw_only=True)
class InteractionFlowModel(NamedElement):
    """
    Agrupa todos los elementos que modelan la interacción con el usuario.

    Asociación (8.3.32):
      - interactionFlowModelElements [0..*]: los elementos del modelo de interacción
        (ventanas, menús, flujos, eventos...).
    """

    interaction_flow_model_elements: tuple[InteractionFlowModelElement, ...] = field(default=())