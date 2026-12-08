"""
La forma neutra entre el formato de entrada y el metamodelo.

Cada validador (XML hoy, JSON mañana) produce Nodos, y el constructor solo entiende
de Nodos. Gracias a esta pieza el constructor no sabe de lxml ni de ningún formato,
y agregar un formato nuevo no lo obliga a cambiar.
"""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Nodo:
    """Un elemento de la entrada, ya validado en su estructura."""

    etiqueta: str                      # "Window"
    atributos: dict                    # {"id": "w1", "name": "Inicio"} - todo texto
    hijos: tuple = field(default=())   # otros Nodo, para cuando llegue la contención