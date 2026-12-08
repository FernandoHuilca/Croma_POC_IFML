from Metamodelo.core import DomainModel, IFMLModel, InteractionFlowModel
from Metamodelo.extensions import Window

TIPOS_POR_ETIQUETA = {
    'IFMLModel': IFMLModel,
    'InteractionFlowModel': InteractionFlowModel,
    'DomainModel': DomainModel,
    'Window': Window,
}

__all__ = ['TIPOS_POR_ETIQUETA', 'DomainModel', 'IFMLModel', 'InteractionFlowModel', 'Window']