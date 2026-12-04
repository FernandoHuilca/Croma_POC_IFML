"""IFML::Core::InteractionFlowModelElement — sección 8.3.33 de la especificación."""

from dataclasses import dataclass

from .element import Element


@dataclass(frozen=True, kw_only=True)
class InteractionFlowModelElement(Element):
    """
    Generaliza todo lo que forma parte de un InteractionFlowModel. Abstracta en el estándar.

    No aporta atributos propios. Se modela igual porque es un eslabón real de la
    jerarquía: de aquí cuelgan también InteractionFlow, Parameter y Expression.
    """