/**
 * Convert a linear 0-1 slider value to a perceptually linear audio volume.
 * Human hearing is logarithmic — squaring the value matches perceived loudness.
 * 5% slider → 0.25% actual, 50% slider → 25% actual, 100% → 100%.
 */
export function toAudioVolume(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  return c * c;
}
