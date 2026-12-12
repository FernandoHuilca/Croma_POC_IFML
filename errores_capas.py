"""
Base común de los errores de lectura de la POC.

Cada error de lectura indica la capa que lo produjo:
  CAPA 1: documento XML (formato, raíz y esquema XSD).
  CAPA 2: metamodelo (reglas OCL).

La generación de HTML tiene su propio ErrorDeGeneracion.
"""


class ErrorDeCapa(Exception):
    """Error con la capa y el detalle incluidos en el mensaje."""

    capa: int = 0
    nombre_capa: str = ''

    def __init__(self, detalle):
        super().__init__(detalle)
        self.detalle = detalle  # Mensaje sin la etiqueta de capa

    def __str__(self):
        return f'ERROR CAPA {self.capa} ({self.nombre_capa}): {self.detalle}'