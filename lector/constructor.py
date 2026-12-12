"""
CAPA 2: convierte Nodos en objetos del metamodelo.

No conoce XML ni JSON. Aquí se comprueba que la etiqueta y los atributos existan,
se convierten los nombres camelCase a snake_case y el texto al tipo declarado, y
se colocan los hijos en los campos que los admiten.
"""

import re
from dataclasses import fields
from typing import get_args, get_origin

from lector.errores import ErrorDeMetamodelo
from metamodelo import TIPOS_POR_ETIQUETA
from metamodelo.core import Element
from metamodelo.errores import ErrorDeRestriccion


# Conversión del texto de entrada al tipo que declara el metamodelo.
CONVERSORES = {
    str: lambda valor: valor,
    bool: lambda valor: valor in ('true', '1'),
    int: int,
}

# Corta antes de una mayúscula que sigue a minúscula o dígito (nombreTecnico)
# y antes de la última mayúscula de una sigla (HTTPServer). Así isXOR -> is_xor.
_CORTE = re.compile(r'(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])')


def _a_snake(nombre):
    """Convierte camelCase a snake_case: isNewWindow -> is_new_window."""
    return _CORTE.sub('_', nombre).lower()


def _campos_para_hijos(tipo):
    """
    Devuelve (nombre, tipo admitido, es_colección) por cada campo que recibe
    otros elementos. Una tupla representa [0..*] y una metaclase suelta, [1].
    """
    encontrados = []
    for campo in fields(tipo):
        anotacion = campo.type
        if get_origin(anotacion) is tuple:
            encontrados.append((campo.name, get_args(anotacion)[0], True))
        elif isinstance(anotacion, type) and issubclass(anotacion, Element):
            encontrados.append((campo.name, anotacion, False))
    return encontrados


def _colocar_hijos(tipo, nodo, datos):
    """Construye los hijos y los reparte en los campos correspondientes."""
    destinos = _campos_para_hijos(tipo)
    for nodo_hijo in nodo.hijos:
        hijo = construir(nodo_hijo)
        for nombre, admitido, es_coleccion in destinos:
            if not isinstance(hijo, admitido):
                continue
            if es_coleccion:
                datos.setdefault(nombre, []).append(hijo)
                break
            if nombre not in datos:
                datos[nombre] = hijo
                break
        else:
            raise ErrorDeMetamodelo(
                f'"{tipo.__name__}" no admite un "{type(hijo).__name__}" como hijo.'
            )

    # Las colecciones se guardan como tuplas: los objetos del metamodelo son inmutables.
    for nombre, _, es_coleccion in destinos:
        if es_coleccion and nombre in datos:
            datos[nombre] = tuple(datos[nombre])


def construir(nodo):
    """
    Nodo -> objeto del metamodelo.

    Lanza ErrorDeMetamodelo si la etiqueta no existe, si un atributo no está
    declarado o si un valor no se puede convertir al tipo esperado.
    """
    tipo = TIPOS_POR_ETIQUETA.get(nodo.etiqueta)
    if tipo is None:
        conocidas = ', '.join(sorted(TIPOS_POR_ETIQUETA))
        raise ErrorDeMetamodelo(
            f'"{nodo.etiqueta}" no es una metaclase instanciable. Disponibles: {conocidas}.'
        )

    tipos_de_campo = {campo.name: campo.type for campo in fields(tipo)}
    datos = {}
    for nombre_entrada, valor in nodo.atributos.items():
        nombre = _a_snake(nombre_entrada)
        if nombre not in tipos_de_campo:
            raise ErrorDeMetamodelo(f'"{tipo.__name__}" no declara el atributo "{nombre_entrada}".')
        try:
            datos[nombre] = CONVERSORES[tipos_de_campo[nombre]](valor)
        except (ValueError, KeyError) as error:
            raise ErrorDeMetamodelo(
                f'"{nombre_entrada}" no admite el valor {valor!r}: se esperaba '
                f'{tipos_de_campo[nombre].__name__}.'
            ) from error

    _colocar_hijos(tipo, nodo, datos)
    try:
        return tipo(**datos)
    except ErrorDeRestriccion as fallo:
        # Traducimos el error del metamodelo para que el lector solo exponga
        # sus propios errores.
        raise ErrorDeMetamodelo(str(fallo)) from fallo
    except TypeError as fallo:
        raise ErrorDeMetamodelo(
            f'No se pudo construir "{tipo.__name__}": {fallo}'
        ) from fallo