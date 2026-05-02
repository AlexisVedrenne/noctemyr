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

class PinSprite extends Container {
  private bodyGfx: Graphics;
  private radiusGfx: Graphics;
  private iconText: Text;
  private badgeGfx: Graphics;
  private labelText: Text;

  constructor() {
    super();
    this.radiusGfx = new Graphics();
    this.bodyGfx = new Graphics();
    this.iconText = new Text({
      text: '',
      style: new TextStyle({ fontFamily: '"Material Design Icons"', fontSize: 18, fill: '#81D4FA' }),
    });
    this.iconText.anchor.set(0.5, 0.5);
    this.badgeGfx = new Graphics();
    this.labelText = new Text({
      text: '',
      style: new TextStyle({
        fontFamily: 'sans-serif',
        fontSize: 25,
        fill: '#ffffff',
        fontWeight: '700',
        stroke: { color: 0x000000, width: 3 },
      }),
    });
    this.labelText.anchor.set(0.5, 1);
    this.labelText.position.set(0, -28);
    this.labelText.visible = false;

    this.addChild(this.radiusGfx);
    this.addChild(this.bodyGfx);
    this.addChild(this.iconText);
    this.addChild(this.badgeGfx);
    this.addChild(this.labelText);
  }

  update(pin: MapPinDto, isMJ: boolean, isPreparation: boolean, gridSize: number): void {
    this.position.set(pin.posX, pin.posY);

    const hidden = isMJ && !pin.isVisibleToPlayers;
    const borderColor = pin.triggerOnApproach ? 0xffb300 : pin.isVisibleToPlayers ? 0x81d4fa : 0x616161;
    const iconColor = pin.triggerOnApproach ? '#FFB300' : pin.isVisibleToPlayers ? '#81D4FA' : '#9E9E9E';
    this.alpha = hidden ? 0.5 : 1;

    // Body: circle + nib
    this.bodyGfx.clear();
    this.bodyGfx
      .poly([-6, 14, 6, 14, 0, 26])
      .fill({ color: 0x0f0f19, alpha: 0.9 });
    this.bodyGfx
      .circle(0, 0, 20)
      .fill({ color: 0x0f0f19, alpha: 0.9 })
      .stroke({ color: borderColor, width: 2, alpha: 0.9 });

    // Icon
    const iconName = PIN_ICONS[pin.type] ?? 'mdi-map-marker';
    this.iconText.text = getMdiChar(iconName);
    this.iconText.style.fill = iconColor;
    this.iconText.position.set(0, 0);

    // Radius circle: visible to MJ in preparation only, never to players (but still hit-testable)
    this.radiusGfx.clear();
    const showRadius = isMJ && isPreparation && (pin.triggerOnApproach || pin.isClickable);
    if (showRadius) {
      const r = Math.max(pin.triggerRadius, 0.5) * gridSize;
      const rc = pin.triggerOnApproach ? 0xffa000 : 0x64b5f6;
      this.radiusGfx
        .circle(0, 0, r)
        .fill({ color: rc, alpha: 0.09 })
        .stroke({ color: rc, width: 1.5, alpha: 0.7 });
    }

    // Hidden badge (small dark dot, eye-off char)
    this.badgeGfx.clear();
    if (hidden) {
      this.badgeGfx.circle(13, -13, 7).fill({ color: 0x212121, alpha: 1 });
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
  private container: Container;
  private sprites = new Map<string, PinSprite>();

  constructor(parent: Container) {
    this.container = new Container();
    parent.addChild(this.container);
  }

  setPins(
    pins: MapPinDto[],
    isMJ: boolean,
    isPreparation: boolean,
    gridSize: number,
    dragOverride: { pinId: string; x: number; y: number } | null,
    hoveredPinId: string | null,
  ): void {
    const seen = new Set<string>();

    for (const pin of pins) {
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

      sprite.update(effective, isMJ, isPreparation, gridSize);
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
