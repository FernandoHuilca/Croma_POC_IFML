"""Marca de metaclase abstracta, según la especificación de IFML."""


def abstracta(cls):
    """
    Marca una metaclase como abstracta: no se puede instanciar directamente,
    pero sus subclases sí.

    No se usa abc.ABC porque aquí no hay métodos abstractos que declarar; solo
    hace falta impedir que se instancie la clase base.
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