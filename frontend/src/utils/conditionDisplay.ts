import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

type Translate = (key: string) => string;
type Effects = Pick<ConditionDefinitionDto, 'animationType' | 'animationSpeed' | 'showAura' | 'auraSize'>;

/** "Pulsation, lente · Aura petite" — the visual effects in words, translated. */
export function conditionEffectsText(t: Translate, c: Effects): string {
  const parts: string[] = [];
  if (c.animationType !== 'none') {
    parts.push(`${t(`admin.conditions.animation.${c.animationType}`)}, ${t(`admin.conditions.speed.${c.animationSpeed}`).toLowerCase()}`);
  }
  if (c.showAura) parts.push(`${t('admin.conditions.auraShort')} ${t(`admin.conditions.aura.${c.auraSize}`).toLowerCase()}`);
  return parts.length ? parts.join(' · ') : t('admin.conditions.noEffect');
}

/** Stable identifier from a name: "Empoisonné" -> "empoisonne". Same pattern as the server. */
export function slugifyKey(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

/** True when the Material Design icon font has a glyph for this name (unknown names render nothing). */
export function iconExists(name: string): boolean {
  if (!/^mdi-[a-z0-9-]+$/.test(name)) return false;
  const el = document.createElement('i');
  el.className = `mdi ${name}`;
  el.style.position = 'absolute';
  el.style.visibility = 'hidden';
  document.body.appendChild(el);
  const content = getComputedStyle(el, '::before').content;
  el.remove();
  return !!content && content !== 'none' && content !== 'normal' && content !== '""';
}
