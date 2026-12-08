"""
Restricciones OCL de IFML::Core que un XSD no puede expresar.

El XSD comprueba estructura: qué elementos caben dentro de qué, cuántas veces, y de
qué tipo son sus atributos. No puede comprobar una regla cuyo resultado dependa del
VALOR de un atributo ("si isXOR es verdadero, entonces..."). Esas viven aquí.

Las dos restricciones de ViewContainer son "xorMustHaveADefaultParent" y
"defaultMustHaveXorParent". Ojo: en el texto de la especificación una de las dos
expresiones OCL está mal escrita (le falta el implies). Se implementa la intención.
"""

from ..errores import ErrorDeRestriccion


def _contenedores(hijos):
    """De los hijos, los que son contenedores: solo ellos tienen isXOR / isDefault."""
    # Importación diferida: view_container importa este módulo, así que importarlo
    # arriba crearía un ciclo. Dentro de la función se resuelve en la primera llamada,
    # cuando los dos módulos ya terminaron de cargarse.
    from .view_container import ViewContainer

    return [hijo for hijo in hijos if isinstance(hijo, ViewContainer)]


def _xor_exige_un_defecto(id_padre, contenedores):
    """
    "xorMustHaveADefaultParent".

    Un contenedor XOR muestra uno solo de sus hijos a la vez, así que tiene que haber
    exactamente uno marcado como el que se ve al entrar. Ni cero (no sabría qué
    mostrar) ni dos (no sabría cuál de los dos).
    """
    defecto = [c for c in contenedores if c.is_default]
    if len(defecto) != 1:
        raise ErrorDeRestriccion(
            f'"{id_padre}" tiene isXOR pero {len(defecto)} de sus contenedores hijos '
            f'tienen isDefault. Debe haber exactamente uno.'
        )


def _defecto_exige_padre_xor(id_padre, contenedores):
    """
    "defaultMustHaveXorParent".

    isDefault significa "soy el que se ve primero entre mis hermanos". Eso solo tiene
    sentido si el padre es XOR: si el padre muestra a todos sus hijos a la vez, ser
    "el primero" no quiere decir nada.
    """
    for hijo in contenedores:
        if hijo.is_default:
            raise ErrorDeRestriccion(
                f'"{hijo.id}" tiene isDefault pero su padre "{id_padre}" no tiene isXOR. '
                f'isDefault solo tiene sentido dentro de un contenedor XOR.'
            )


def verificar_contenido(*, id_padre, hijos, padre_es_xor):
    """
    Comprueba las restricciones de un conjunto de hijos, desde el padre.

    Las dos restricciones son las dos caras de la misma moneda, y por eso salen de un
    solo if: si el padre es XOR debe haber exactamente un hijo por defecto; si no es
    XOR no puede haber ninguno.
    """
    contenedores = _contenedores(hijos)
    if padre_es_xor:
        _xor_exige_un_defecto(id_padre, contenedores)
    else:
        _defecto_exige_padre_xor(id_padre, contenedores)