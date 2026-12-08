"""
CAPA 2: convierte Nodos en objetos del metamodelo.

No sabe de XML ni de JSON: solo de Nodos y del metamodelo. Aquí se rechaza lo que el
metamodelo no admite, y se hacen las dos conversiones que la entrada no trae hechas:
los nombres (camelCase a snake_case) y los tipos (todo llega como texto).
"""

import re
from dataclasses import fields
from typing import get_args, get_origin

from lector.errores import ErrorDeMetamodelo
from Metamodelo import TIPOS_POR_ETIQUETA
from Metamodelo.core import Element
from Metamodelo.errores import ErrorDeRestriccion



# Cómo se convierte el texto de la entrada al tipo que declara el metamodelo.
CONVERSORES = {
    str: lambda valor: valor,
    bool: lambda valor: valor in ('true', '1'),
    int: int,
}

# Corta antes de una mayúscula que sigue a minúscula o dígito (nombreTecnico), y antes
# de la última mayúscula de una sigla que precede a una palabra (HTTPServer). Así las
# siglas quedan enteras: isXOR -> is_xor, y no is_x_o_r.
_CORTE = re.compile(r'(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])')


def _a_snake(nombre):
    """isNewWindow -> is_new_window, isXOR -> is_xor (la entrada usa camelCase)."""
    return _CORTE.sub('_', nombre).lower()

def _campos_para_hijos(tipo):
    """
    Campos de una metaclase que reciben otros elementos, no valores sueltos.

    Devuelve (nombre, tipo_admitido, es_coleccion) por cada uno. La distinción sale
    de la propia anotación: una tupla es un [0..*] y una metaclase suelta, un [1].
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
    """Construye los hijos del nodo y los reparte en los campos que los admiten."""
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

    Lanza ErrorDeMetamodelo si la etiqueta no corresponde a ninguna metaclase
    instanciable, si trae un atributo que esa metaclase no declara, o si un valor no
    se puede convertir al tipo declarado.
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
        # El metamodelo habla su idioma; el lector traduce al suyo. Quien use el
        # lector solo tiene que conocer los errores de lector/errores.py.
        raise ErrorDeMetamodelo(str(fallo)) from fallo
    except TypeError as fallo:
        raise ErrorDeMetamodelo(
            f'No se pudo construir "{tipo.__name__}": {fallo}'
        ) from fallo