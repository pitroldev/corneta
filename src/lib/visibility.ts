function updateVisibility() {
  document.documentElement.toggleAttribute(
    "data-window-hidden",
    document.hidden,
  );
}
document.addEventListener("visibilitychange", updateVisibility);
updateVisibility();
