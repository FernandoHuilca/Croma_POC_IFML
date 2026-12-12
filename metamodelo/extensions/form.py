"""IFML::Extensions::Form — sección 8.4.4 de la especificación."""

from dataclasses import dataclass

from ..core import ViewComponent
from ..errores import ErrorDeRestriccion
from .field import Field


@dataclass(frozen=True, kw_only=True)
class Form(ViewComponent):
    """
    Formulario de entrada compuesto por Fields.

    No añade atributos. Pendiente: OnSubmitEvent.

    Restricción mustHaveAtLeastOneField: debe tener al menos un Field.
    La especificación usa oclIsTypeOf(Field), pero Field es abstracta y
    oclIsTypeOf solo acepta el tipo exacto; por eso aquí se usa isinstance,
    que acepta Field y sus subtipos.
    """

    def __post_init__(self):
        if not any(isinstance(parte, Field) for parte in self.view_component_parts):
            raise ErrorDeRestriccion(
                f'"{self.id}" es un Form y no tiene ningún Field. Un Form necesita al '
                f'menos uno (un SimpleField o un SelectionField).'
            )