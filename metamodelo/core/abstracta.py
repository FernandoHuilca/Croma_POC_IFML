"""Marca de metaclase abstracta, según la especificación de IFML."""


def abstracta(cls):
    """
    Marca una metaclase como abstracta: no se puede instanciar directamente,
    pero sus subclases sí.

    IFML declara "Abstract: Yes" en varias metaclases que solo existen para aportar
    atributos por herencia. No se usa abc.ABC porque solo bloquea la instanciación
    cuando hay un @abstractmethod pendiente, y aquí no hay ningún método que declarar.
    """

    def __new__(subclase, *args, **kwargs):
        if subclase is cls:
            raise TypeError(
                f'{cls.__name__} es abstracta en la especificación de IFML. '
                f'Instancia una de sus subclases.'
            )
        return object.__new__(subclase)

    cls.__new__ = __new__
    return cls