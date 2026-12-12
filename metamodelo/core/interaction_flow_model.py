"""IFML::Core::InteractionFlowModel — sección 8.3.32 de la especificación."""

from dataclasses import dataclass, field

from .interaction_flow_model_element import InteractionFlowModelElement
from .named_element import NamedElement
from .reglas import verificar_contenido


@dataclass(frozen=True, kw_only=True)
class InteractionFlowModel(NamedElement):
    """
    Agrupa los elementos que modelan la interacción con el usuario.

    Asociación (8.3.32):
      - interactionFlowModelElements [0..*]
    """

    interaction_flow_model_elements: tuple[InteractionFlowModelElement, ...] = field(default=())

    def __post_init__(self):
        # Un InteractionFlowModel no tiene isXOR, así que sus hijos directos
        # no pueden estar marcados con isDefault.
        verificar_contenido(
            id_padre=self.id,
            hijos=self.interaction_flow_model_elements,
            padre_es_xor=False,
        )