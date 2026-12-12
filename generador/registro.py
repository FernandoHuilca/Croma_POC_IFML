"""
Relación entre metaclases y plantillas.

Solo las metaclases instanciables tienen plantilla. Para agregar una nueva,
se crea su plantilla y se añade una línea aquí.
"""

from metamodelo.extensions import Form, SimpleField, Window

PLANTILLAS_POR_TIPO = {
    Form: 'extensions/form.html',
    SimpleField: 'extensions/simple_field.html',
    Window: 'extensions/window.html',
}