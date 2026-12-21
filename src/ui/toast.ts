let timer: ReturnType<typeof setTimeout>;

/** A short message at the bottom of the page. The empty element is in the root layout. */
export function toast(text: string, alert = false) {
  const box = document.getElementById("toast");
  if (!box) return;
  box.textContent = text;
  box.className = alert ? "alert" : "";
  if (box.matches(":popover-open")) box.hidePopover(); // shown again, so it is above an open window
  box.showPopover();
  clearTimeout(timer);
  timer = setTimeout(() => box.hidePopover(), alert ? 5000 : 3200);
}
