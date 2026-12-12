"""IFML::Core::IFMLModel — sección 8.3.28 de la especificación."""

from dataclasses import dataclass

from .domain_model import DomainModel
from .interaction_flow_model import InteractionFlowModel
from .named_element import NamedElement


@dataclass(frozen=True, kw_only=True)
class IFMLModel(NamedElement):
    """
    Contenedor superior del modelo IFML.

    Asociaciones (8.3.28):
      - interactionFlowModel [1]: modelo de la interacción.
      - domainModel [1]: modelo de los conceptos del dominio.

    Ambas son obligatorias: por eso no tienen valor por defecto.
    Pendiente: viewpoints [0..*].
    """

    interaction_flow_model: InteractionFlowModel
    domain_model: DomainModel