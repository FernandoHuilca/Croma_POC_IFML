"""Croma::Pantalla — extensión propia, NO forma parte del estándar IFML."""

from dataclasses import dataclass

from metamodelo.extensiones import Window


@dataclass(frozen=True, kw_only=True)
class Pantalla(Window):
    """
    Una pantalla de un proyecto de Croma.

    Hereda de IFML::Extensions::Window, así que es un Window, un ViewContainer y un
    Element del estándar. Agrega lo que Croma necesita y el estándar no cubre.
    """

    # --- Semántica: identifican la pantalla dentro del modelo ---
    # IFML aporta un solo "name"; en Croma es el nombre de negocio que ve el estudiante.
    codigo: str            # Identificador corto de negocio, por ejemplo "VC-01"
    nombre_tecnico: str    # Nombre para el código generado, por ejemplo "PantallaInicio"

    # --- Presentación: cómo se DIBUJA en el lienzo, no qué SIGNIFICA ---
    # IFML no modela esto a propósito; en UML y BPMN vive en una especificación aparte
    # (Diagram Interchange). El generador de código ignora estos atributos.
    x: int
    y: int
    ancho: int = 360