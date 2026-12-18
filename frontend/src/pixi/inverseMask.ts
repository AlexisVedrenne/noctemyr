import type { Container } from 'pixi.js';

/**
 * Puts an inverse mask on `target` (what is under `mask` is hidden), or removes it (null).
 *
 * Pixi 8 trap: `setMask({ mask: null })` does NOT remove the mask, it only merges the options;
 * the old mask stays, no longer inverse, so an empty one then hid everything (weather gone on a
 * level without roofs after visiting one with roofs). Removal goes through `mask = null`.
 */
export function setInverseMask(target: Container, mask: Container | null): void {
  if (mask) {
    target.setMask({ mask, inverse: true });
    return;
  }
  target.mask = null;
  target.setMask({ inverse: false });
}
