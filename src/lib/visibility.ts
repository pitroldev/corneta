const root = document.documentElement;
function update() {
  root.toggleAttribute("data-window-hidden", document.hidden);
  root.toggleAttribute("data-window-inactive", !document.hasFocus());
}
document.addEventListener("visibilitychange", update);
window.addEventListener("focus", update);
window.addEventListener("blur", update);
update();
