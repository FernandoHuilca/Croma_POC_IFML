"""IFML::Core::ViewComponent."""

from dataclasses import dataclass, field

from .view_component_part import ViewComponentPart
from .view_element import ViewElement


@dataclass(frozen=True, kw_only=True)
class ViewComponent(ViewElement):
    """
    Elemento de la interfaz que muestra contenido o recoge datos del usuario.
    Se compone de ViewComponentParts.

    Es instanciable en IFML, pero genérico: el generador solo tiene plantillas
    para sus subclases (Form, etc.). Pendiente: activationExpression,
    viewElementEvents y viewContainer.
    """

    view_component_parts: tuple[ViewComponentPart, ...] = field(default=())