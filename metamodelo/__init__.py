"""Metamodelo IFML: clases instanciables y su etiqueta XML."""

from metamodelo.core import (
    DomainModel,
    IFMLModel,
    InteractionFlowModel,
    ViewComponent,
    ViewComponentPart,
)
from metamodelo.extensions import Form, SimpleField, Window

# Etiquetas XML que el lector puede convertir en objetos.
TIPOS_POR_ETIQUETA = {
    'IFMLModel': IFMLModel,
    'InteractionFlowModel': InteractionFlowModel,
    'DomainModel': DomainModel,
    'ViewComponent': ViewComponent,
    'ViewComponentPart': ViewComponentPart,
    'Form': Form,
    'SimpleField': SimpleField,
    'Window': Window,
}

__all__ = [
    'TIPOS_POR_ETIQUETA',
    'DomainModel',
    'Form',
    'IFMLModel',
    'InteractionFlowModel',
    'SimpleField',
    'ViewComponent',
    'ViewComponentPart',
    'Window',
]