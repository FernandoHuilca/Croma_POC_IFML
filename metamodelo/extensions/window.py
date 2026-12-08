"""IFML::Extensions::Window — sección 8.4.19 de la especificación."""

from dataclasses import dataclass

from Metamodelo.core import ViewContainer


@dataclass(frozen=True, kw_only=True)
class Window(ViewContainer):
    """
    Un tipo especial de ViewContainer que modela el concepto de ventana en IFML.

    Atributos (8.4.19):
      - isNewWindow: si es true, el contenedor se abre como una ventana nueva.
      - isModal: si es true, la ventana se dibuja como una ventana modal.

    Hereda de ViewContainer, así que ya trae id, name, isLandmark, isDefault e isXOR.
    """

    is_modal: bool = False
    is_new_window: bool = False