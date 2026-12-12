"""
Restricciones OCL de IFML::Core que el XSD no puede comprobar.

El XSD valida la estructura y los tipos, pero no reglas que dependen del valor
de un atributo, como "si isXOR es true, debe haber un hijo isDefault". Esas
reglas se aplican aquí.

Nota: en el texto de la especificación una de las expresiones OCL de
ViewContainer está mal escrita (le falta un implies). Implementamos la
intención de la regla.
"""

from ..errores import ErrorDeRestriccion


def _contenedores(hijos):
    """Devuelve solo los hijos que son ViewContainer."""
    # Importación diferida para evitar el ciclo con view_container.
    from .view_container import ViewContainer

    return [hijo for hijo in hijos if isinstance(hijo, ViewContainer)]


def _xor_exige_un_defecto(id_padre, contenedores):
    """
    xorMustHaveADefaultParent.

    Un contenedor XOR muestra un solo hijo a la vez; debe haber exactamente
    uno marcado con isDefault.
    """
    defecto = [c for c in contenedores if c.is_default]
    if len(defecto) != 1:
        raise ErrorDeRestriccion(
            f'"{id_padre}" tiene isXOR pero {len(defecto)} de sus contenedores hijos '
            f'tienen isDefault. Debe haber exactamente uno.'
        )


def _defecto_exige_padre_xor(id_padre, contenedores):
    """
    defaultMustHaveXorParent.

    isDefault solo tiene sentido si el padre es XOR. Si el padre muestra todos
    sus hijos, "el primero" no significa nada.
    """
    for hijo in contenedores:
        if hijo.is_default:
            raise ErrorDeRestriccion(
                f'"{hijo.id}" tiene isDefault pero su padre "{id_padre}" no tiene isXOR. '
                f'isDefault solo tiene sentido dentro de un contenedor XOR.'
            )


def verificar_contenido(*, id_padre, hijos, padre_es_xor):
    """
    Comprueba las restricciones de los hijos desde el padre.

    Si el padre es XOR debe haber exactamente un hijo por defecto; si no es
    XOR no puede haber ninguno.
    """
    contenedores = _contenedores(hijos)
    if padre_es_xor:
        _xor_exige_un_defecto(id_padre, contenedores)
    else:
        _defecto_exige_padre_xor(id_padre, contenedores)