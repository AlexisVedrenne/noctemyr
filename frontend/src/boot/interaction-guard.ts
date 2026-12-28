import { defineBoot } from '#q-app';

export default defineBoot(() => {
  function allowContext(el: EventTarget | null): boolean {
    const node = el as HTMLElement | null;
    if (!node) return false;
    const tag = node.tagName?.toLowerCase() || '';
    if (['input', 'textarea', 'select'].includes(tag)) return true;
    if (node.isContentEditable) return true;
    return false;
  }

  function onContextMenu(e: MouseEvent) {
    if (!allowContext(e.target)) {
      e.preventDefault();
    }
  }

  // Disable default context menu app-wide, except inputs/editable fields
  document.addEventListener('contextmenu', onContextMenu);
});
