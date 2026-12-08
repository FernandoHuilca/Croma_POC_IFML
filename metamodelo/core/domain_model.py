"""IFML::Core::DomainModel — sección 8.3.22 de la especificación."""

from dataclasses import dataclass

from .named_element import NamedElement


@dataclass(frozen=True, kw_only=True)
class DomainModel(NamedElement):
    """
    Modelo con los elementos de contenido a los que los ViewComponent acceden para
    obtener información, procesarla y mostrarla. También guarda lo que captura del
    usuario. El estándar presupone que se representa en UML.

    En Croma, este es el sitio de la vista "Datos": entidades y atributos.

    Relación que todavía no implementamos: elements [0..*] (DomainElement).
    OJO: el diagrama 8.1.1 la dibuja como "domainElements", pero la sección 8.3.22
    la llama "elements". Manda el texto.
    """