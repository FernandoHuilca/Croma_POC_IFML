"""IFML::Core — las metaclases del núcleo del estándar."""

from .domain_model import DomainModel
from .element import Element
from .ifml_model import IFMLModel
from .interaction_flow_element import InteractionFlowElement
from .interaction_flow_model import InteractionFlowModel
from .interaction_flow_model_element import InteractionFlowModelElement
from .named_element import NamedElement
from .view_container import ViewContainer
from .view_element import ViewElement

__all__ = [
    'DomainModel',
    'Element',
    'IFMLModel',
    'InteractionFlowElement',
    'InteractionFlowModelElement',
    'InteractionFlowModel',
    'NamedElement',
    'ViewContainer',
    'ViewElement',
]