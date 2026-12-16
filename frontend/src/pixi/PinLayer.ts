import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';

const PIN_ICON_CACHE = new Map<string, string>();
function getMdiChar(iconName: string): string {
  if (PIN_ICON_CACHE.has(iconName)) return PIN_ICON_CACHE.get(iconName)!;
  const el = document.createElement('i');
  el.className = `mdi ${iconName}`;
  el.style.cssText = 'position:absolute;visibility:hidden;';
  document.body.appendChild(el);
  const raw = getComputedStyle(el, '::before').content;
  document.body.removeChild(el);
  const char = raw.replace(/^['"]+|['"]+$/g, '');
  const result = char && char !== 'none' ? char : '?';
  PIN_ICON_CACHE.set(iconName, result);
  return result;
}

const PIN_ICONS: Record<string, string> = {
  Text: 'mdi-file-document-outline',
  Image: 'mdi-image',
  PDF: 'mdi-file-pdf-box',
};

export const PIN_HIT_RADIUS = 22;

/** Same palette as the buttons set on the map (.sg-mapbtn): gold = seen by players, orange = triggers on approach, grey = hidden. */
const PIN_GOLD = 0xfdc800;
const PIN_APPROACH = 0xfb923c;
const PIN_HIDDEN = 0x9aa3b5;
const NIGHT = 0x04080f;
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

class PinSprite extends Container {
  private bodyGfx: Graphics;
  private iconText: Text;
  private badgeGfx: Graphics;
  private badgeText: Text;
  private labelText: Text;

  constructor() {
    super();
    this.bodyGfx = new Graphics();
    this.iconText = new Text({
      text: '',
      style: new TextStyle({ fontFamily: '"Material Design Icons"', fontSize: 18, fill: hex(PIN_GOLD) }),
    });
    this.iconText.anchor.set(0.5, 0.5);
    this.badgeGfx = new Graphics();
    this.badgeText = new Text({
      text: '',
      style: new TextStyle({ fontFamily: '"Material Design Icons"', fontSize: 10, fill: hex(PIN_HIDDEN) }),
    });
    this.badgeText.anchor.set(0.5, 0.5);
    this.badgeText.position.set(14, -14);
    this.labelText = new Text({
      text: '',
      style: new TextStyle({
        fontFamily: 'sans-serif',
        fontSize: 30,
        fill: '#F3F5FA',
        fontWeight: '700',
        stroke: { color: NIGHT, width: 5 },
      }),
    });
    this.labelText.anchor.set(0.5, 1);
    this.labelText.position.set(0, -28);
    this.labelText.visible = false;

    this.addChild(this.bodyGfx);
    this.addChild(this.iconText);
    this.addChild(this.badgeGfx);
    this.addChild(this.badgeText);
    this.addChild(this.labelText);
  }

  update(pin: MapPinDto, isMJ: boolean): void {
    this.position.set(pin.posX, pin.posY);

    const hidden = isMJ && !pin.isVisibleToPlayers;
    const color = hidden ? PIN_HIDDEN : pin.triggerOnApproach ? PIN_APPROACH : PIN_GOLD;
    this.alpha = hidden ? 0.75 : 1;

    // Body: dark halo (readable on light maps), opaque night disc + nib, coloured rim
    this.bodyGfx.clear();
    this.bodyGfx.circle(0, 0, 23).fill({ color: NIGHT, alpha: 0.5 });
    this.bodyGfx.poly([-7, 13, 7, 13, 0, 27]).fill({ color: color, alpha: 1 });
    this.bodyGfx
      .circle(0, 0, 19)
      .fill({ color: NIGHT, alpha: 0.96 })
      .stroke({ color, width: 2.5, alpha: 1 });

    // Icon
    const iconName = PIN_ICONS[pin.type] ?? 'mdi-map-marker';
    this.iconText.text = getMdiChar(iconName);
    this.iconText.style.fill = hex(color);
    this.iconText.position.set(0, 0);

    // Hidden from players (GM only): eye-off mark in the corner
    this.badgeGfx.clear();
    if (hidden) {
      this.badgeGfx.circle(14, -14, 8).fill({ color: NIGHT, alpha: 1 }).stroke({ color: PIN_HIDDEN, width: 1.5 });
      this.badgeText.text = getMdiChar('mdi-eye-off');
    } else {
      this.badgeText.text = '';
    }

    // Label (title)
    if (pin.title && (isMJ || pin.isVisibleToPlayers)) {
      this.labelText.text = pin.title;
    } else {
      this.labelText.text = '';
    }
  }

  showLabel(visible: boolean): void {
    this.labelText.visible = visible && this.labelText.text.length > 0;
  }
}

export class PinLayer {
  readonly container: Container;
  private sprites = new Map<string, PinSprite>();

  constructor(parent: Container) {
    this.container = new Container();
    parent.addChild(this.container);
  }

  setPins(
    pins: MapPinDto[],
    isMJ: boolean,
    dragOverride: { pinId: string; x: number; y: number } | null,
    hoveredPinId: string | null,
  ): void {
    const seen = new Set<string>();

    for (const pin of pins) {
      if (!isMJ && !pin.isVisibleToPlayers) continue;

      seen.add(pin.id);

      let sprite = this.sprites.get(pin.id);
      if (!sprite) {
        sprite = new PinSprite();
        this.container.addChild(sprite);
        this.sprites.set(pin.id, sprite);
      }

      const effective =
        dragOverride?.pinId === pin.id
          ? { ...pin, posX: dragOverride.x, posY: dragOverride.y }
          : pin;

      sprite.update(effective, isMJ);
      sprite.showLabel(pin.id === hoveredPinId);
    }

    for (const [id, sprite] of this.sprites) {
      if (!seen.has(id)) {
        sprite.destroy({ children: true });
        this.sprites.delete(id);
      }
    }
  }

  destroy(): void {
    for (const sprite of this.sprites.values()) sprite.destroy({ children: true });
    this.sprites.clear();
    this.container.destroy({ children: true });
  }
}
