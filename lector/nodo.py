"""
Representación neutra de un elemento de entrada.

El validador produce Nodos y el constructor solo trabaja con ellos. Así el
constructor no depende de XML ni de ningún formato concreto.
"""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Nodo:
    """Un elemento de la entrada, ya validado en su estructura."""

    etiqueta: str                      # Por ejemplo, "Window"
    atributos: dict                    # Valores de texto: {"id": "w1", ...}
    hijos: tuple = field(default=())   # Nodos contenidos