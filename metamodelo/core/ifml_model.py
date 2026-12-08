"""IFML::Core::IFMLModel — sección 8.3.28 de la especificación."""

from dataclasses import dataclass

from .domain_model import DomainModel
from .interaction_flow_model import InteractionFlowModel
from .named_element import NamedElement


@dataclass(frozen=True, kw_only=True)
class IFMLModel(NamedElement):
    """
    Contenedor de nivel superior de todos los elementos de un modelo IFML. Todo se
    agrupa en dos submodelos: el InteractionFlowModel y el DomainModel.

    Asociaciones (8.3.28):
      - interactionFlowModel [1]: el modelo que describe la interacción. Obligatorio.
      - domainModel [1]: el modelo que describe los conceptos del dominio. Obligatorio.

    Los dos llevan [1]: un modelo IFML no existe a medias. Por eso aquí no tienen
    valor por defecto.

    Relación que todavía no implementamos: viewpoints [0..*].
    """

    interaction_flow_model: InteractionFlowModel
    domain_model: DomainModel