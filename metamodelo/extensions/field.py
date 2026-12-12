"""IFML::Extensions::Field."""

from dataclasses import dataclass

from ..core.abstracta import abstracta
from ..core.view_component_part import ViewComponentPart


@abstracta
@dataclass(frozen=True, kw_only=True)
class Field(ViewComponentPart):
    """
    Par valor-tipo que se muestra o se recoge del usuario. Abstracta en IFML.

    Sus variantes son SimpleField y SelectionField. El estándar también la
    relaciona con Parameter, pero Parameter se omite porque esta POC todavía
    no tiene flujos.
    """