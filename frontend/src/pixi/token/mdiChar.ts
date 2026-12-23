const _mdiCharCache = new Map<string, string>();
/** Character of a Material Design icon, for a Pixi text. */
export function getMdiChar(iconName: string): string {
  if (_mdiCharCache.has(iconName)) return _mdiCharCache.get(iconName)!;
  const el = document.createElement('i');
  el.className = `mdi ${iconName}`;
  el.style.cssText = 'position:absolute;visibility:hidden;';
  document.body.appendChild(el);
  const raw = getComputedStyle(el, '::before').content;
  document.body.removeChild(el);
  const char = raw.replace(/^['"]+|['"]+$/g, '');
  const result = char && char !== 'none' && char !== '' ? char : (iconName.split('-').pop()?.[0]?.toUpperCase() ?? '?');
  _mdiCharCache.set(iconName, result);
  return result;
}
