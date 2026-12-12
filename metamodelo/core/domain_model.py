"""IFML::Core::DomainModel — sección 8.3.22 de la especificación."""

from dataclasses import dataclass

from .named_element import NamedElement


@dataclass(frozen=True, kw_only=True)
class DomainModel(NamedElement):
    """
    Modelo de contenido que los ViewComponent consultan y actualizan.
    En Croma aquí vivirían las entidades y sus atributos.

    Pendiente: elements [0..*] (DomainElement). La especificación usa
    "elements" en el texto, aunque el diagrama lo llame "domainElements".
    """