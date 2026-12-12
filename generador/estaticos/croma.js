// Un clic en una pestaña muestra su panel y oculta los demás de ese mismo grupo.
document.addEventListener('click', function (evento) {
  const pestana = evento.target.closest('[role="tab"]');
  if (!pestana) return;
  const lista = pestana.closest('[role="tablist"]');
  lista.querySelectorAll('[role="tab"]').forEach(function (otra) {
    const activa = otra === pestana;
    otra.setAttribute('aria-selected', activa);
    document.getElementById(otra.getAttribute('aria-controls')).hidden = !activa;
  });
});