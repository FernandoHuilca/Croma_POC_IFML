"""
Qué plantilla le corresponde a cada metaclase.

Solo las metaclases instanciables tienen plantilla. Al agregar una nueva se crea su
plantilla y se suma una línea aquí: ningún otro archivo cambia.
"""

from Metamodelo.extensions import Window

PLANTILLAS_POR_TIPO = {
    Window: 'extensions/window.html',
}