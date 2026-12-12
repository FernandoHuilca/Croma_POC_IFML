"""IFML::Core::ViewComponentPart."""

from dataclasses import dataclass

from .interaction_flow_element import InteractionFlowElement


@dataclass(frozen=True, kw_only=True)
class ViewComponentPart(InteractionFlowElement):
    """
    Pieza de un ViewComponent; no existe fuera de él.

    No añade atributos. Pendiente: viewElementEvents, subViewComponentParts
    y activationExpression.

    El XMI de OMG no la marca como abstracta, así que aquí es instanciable.
    Si llega suelta al generador, se rechaza porque no tiene plantilla.
    """