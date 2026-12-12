"""IFML::Extensions::Window — sección 8.4.19 de la especificación."""

from dataclasses import dataclass

from metamodelo.core import ViewContainer


@dataclass(frozen=True, kw_only=True)
class Window(ViewContainer):
    """
    ViewContainer que representa una ventana.

    Atributos (8.4.19):
      - isNewWindow: abre el contenedor en una ventana nueva.
      - isModal: dibuja la ventana como modal.

    Hereda id, name, isLandmark, isDefault e isXOR de ViewContainer.
    """

    is_modal: bool = False
    is_new_window: bool = False