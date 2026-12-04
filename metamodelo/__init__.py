"""
Registro de metaclases instanciables.

Qué etiqueta del XML corresponde a qué clase del metamodelo. Solo entran aquí las
clases concretas que se pueden escribir en un modelo: las abstractas de IFML existen
para aportar atributos por herencia, no para instanciarse.

Al agregar una metaclase nueva, se suma una línea aquí y nada más cambia.
"""

from metamodelo.croma import Pantalla

TIPOS_POR_ETIQUETA = {
    'Pantalla': Pantalla,
}

__all__ = ['TIPOS_POR_ETIQUETA', 'Pantalla']