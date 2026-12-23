<template>
  <div class="lap" :class="{ 'lap--off': !active }" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <canvas ref="canvasRef" class="lap-canvas" :style="{ width: `${size}px`, height: `${size}px` }" />
  </div>
</template>

<script setup lang="ts">
// Live preview of a light: same animation code as the map (pixi/lightAnimations), drawn on a small canvas.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import {
  WAVE_COUNT, animateLight, freshState, speedFactor, strengthFactor, type LightAnimState,
} from 'src/pixi/lightAnimations';

const props = withDefaults(defineProps<{
  color: string;
  animation: string;
  speed?: number;
  strength?: number;
  /** Light intensity (0..2 on placed lights, 0..1 on characters). */
  intensity?: number;
  active?: boolean;
  /** Diameter in CSS pixels. */
  size?: number;
}>(), { speed: 0.5, strength: 0.5, intensity: 1, active: true, size: 112 });

const canvasRef = ref<HTMLCanvasElement | null>(null);
const { reduced } = useReducedMotion();
const state: LightAnimState = freshState();
const seed = Math.random() * 1000;
let time = 0;
let last = 0;
let raf = 0;

function rgbOf(hex: string): [number, number, number] {
  const c = (hex || '#ffc864').replace('#', '');
  const n = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c.slice(0, 6), 16);
  return Number.isNaN(n) ? [255, 200, 100] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function draw(): void {
  const cv = canvasRef.value;
  const ctx = cv?.getContext('2d');
  if (!cv || !ctx) return;
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== props.size * dpr) { cv.width = props.size * dpr; cv.height = props.size * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, props.size, props.size);
  ctx.globalCompositeOperation = 'lighter';

  const s = state;
  // Chroma turns the colour itself: white light, tinted by the animation (as on the map).
  const base = props.animation === 'chroma' ? [255, 255, 255] : rgbOf(props.color);
  const tr = (s.tint >> 16) & 255;
  const tg = (s.tint >> 8) & 255;
  const tb = s.tint & 255;
  const rgb = [base[0]! * tr / 255, base[1]! * tg / 255, base[2]! * tb / 255].map(Math.round);
  const strength = Math.min(1, 0.35 + Math.min(props.intensity, 2) * 0.4);
  const R = props.size * 0.44;

  const halo = (scaleX: number, scaleY: number, alpha: number) => {
    if (alpha <= 0.002) return;
    ctx.save();
    ctx.translate(props.size / 2 + s.offsetX * R, props.size / 2 + s.offsetY * R);
    ctx.rotate(s.rotation);
    ctx.scale(scaleX, scaleY);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    const a = alpha * strength;
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`);
    g.addColorStop(0.35, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a * 0.7})`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  halo(s.scaleX, s.scaleY, s.alpha);
  for (let i = 0; i < WAVE_COUNT; i++) {
    const p = s.waves?.[i];
    if (p === undefined) continue;
    halo(0.25 + p * 0.9, 0.25 + p * 0.9, (1 - p) * (1 - p) * 0.9);
  }
  if (s.beam !== null) {
    ctx.save();
    ctx.translate(props.size / 2, props.size / 2);
    ctx.beginPath();
    const half = (25 * Math.PI) / 180;
    for (const b of [0, Math.PI]) {
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R * 1.1, s.beam + b - half, s.beam + b + half);
      ctx.closePath();
    }
    ctx.clip();
    ctx.translate(-props.size / 2, -props.size / 2);
    halo(1, 1, 1);
    ctx.restore();
  }
}

function frame(now: number): void {
  const dt = last ? Math.min(now - last, 100) / 1000 : 0;
  last = now;
  time += dt * speedFactor(props.speed);
  if (!animateLight(props.animation, time, seed, strengthFactor(props.strength), state)) Object.assign(state, freshState());
  draw();
  raf = requestAnimationFrame(frame);
}

function start(): void {
  cancelAnimationFrame(raf);
  last = 0;
  if (reduced.value || !props.active) {
    Object.assign(state, freshState());
    draw();
    return;
  }
  raf = requestAnimationFrame(frame);
}

onMounted(start);
watch(() => [reduced.value, props.active] as const, start);
// Still image (reduced motion, light off): redraw when a setting changes.
watch(() => [props.color, props.animation, props.intensity] as const, () => { if (reduced.value || !props.active) draw(); });
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<style scoped lang="scss">
.lap {
  flex: none;
  border-radius: 50%;
  background: radial-gradient(circle, #141a2b 0%, #070a12 75%);
  border: 1px solid var(--line-soft, rgba(255, 255, 255, 0.08));
  display: grid; place-items: center; overflow: hidden;
}
.lap-canvas { display: block; }
.lap--off .lap-canvas { opacity: 0.25; filter: grayscale(1); }
</style>
