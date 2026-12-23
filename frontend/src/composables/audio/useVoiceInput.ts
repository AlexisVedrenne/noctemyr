import { computed, ref } from 'vue';

/**
 * Voice input of this page: who is speaking, for the sonar ring on the token and the party panel.
 * One instance per page (module state): the party panel's controls and the game page share it.
 * The microphone never leaves the computer: only "speaking / silent" and a coarse level are sent.
 *
 * Detection (recherches : hark, VAD à seuil adaptatif) :
 * - the signal is band-passed to the voice (~250-3500 Hz): keyboard clicks, fans, bumps on the
 *   table, breathing count much less;
 * - an AudioWorklet measures the real RMS level in dB every 1024 samples (~21 ms), on the audio
 *   thread (requestAnimationFrame stops when the window is hidden, Discord in front);
 * - automatic sensitivity follows the room's noise floor (quick to go down, slow to go up, frozen
 *   while speaking); manual sensitivity = fixed threshold;
 * - two thresholds (start / keep speaking), ~85 ms of voice to start, 450 ms of silence to stop:
 *   a click or a short cough does not light the ring, a pause between two words does not drop it.
 * Push-to-talk: speaking while a key (or a mouse side button) is held; the mic, when allowed, only
 * gives the level.
 */

export type VoiceMode = 'auto' | 'ptt';
/** 1 soft, 2 normal, 3 loud. */
export type VoiceLevel = 1 | 2 | 3;

const LS = {
  on: 'noctaris:voice-on',
  mode: 'noctaris:voice-mode',
  ptt: 'noctaris:voice-ptt',
  sens: 'noctaris:voice-sensitivity',
  auto: 'noctaris:voice-auto',
  device: 'noctaris_mic_device_id',
};
const read = (k: string, fallback: string) => { try { return localStorage.getItem(k) ?? fallback; } catch { return fallback; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

const FLOOR_DB = -80;
const RANGE_DB = 70; // meter: -80 dB … -10 dB
const START_FRAMES = 4; // ~85 ms above the start threshold
const HANGOVER_MS = 450;
const PTT_RELEASE_MS = 150;

const LEVEL_WORKLET = `
class NoctarisVoiceLevel extends AudioWorkletProcessor {
  constructor() { super(); this.sum = 0; this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) { for (let i = 0; i < ch.length; i++) this.sum += ch[i] * ch[i]; this.n += ch.length; }
    else this.n += 128;
    if (this.n >= 1024) {
      const rms = Math.sqrt(this.sum / this.n);
      this.port.postMessage(rms > 1e-7 ? 20 * Math.log10(rms) : -140);
      this.sum = 0; this.n = 0;
    }
    return true;
  }
}
registerProcessor('noctaris-voice-level', NoctarisVoiceLevel);
`;

// ── Settings (remembered on this device) ─────────────────────────────
const enabled = ref(read(LS.on, 'false') === 'true');
const mode = ref<VoiceMode>(read(LS.mode, 'auto') === 'ptt' ? 'ptt' : 'auto');
/** KeyboardEvent.code, or "Mouse3" / "Mouse4" for the side buttons of a mouse. */
const pttCode = ref(read(LS.ptt, 'KeyT'));
const autoSensitivity = ref(read(LS.auto, 'true') !== 'false');
/** 0 = only a loud voice, 1 = the faintest whisper (manual mode). */
const sensitivity = ref(Math.min(1, Math.max(0, Number(read(LS.sens, '0.6')) || 0.6)));
const deviceId = ref(read(LS.device, ''));

// ── Live state ───────────────────────────────────────────────────────
const devices = ref<MediaDeviceInfo[]>([]);
const micActive = ref(false); // the microphone is captured
const micError = ref<'denied' | 'missing' | null>(null);
const speaking = ref(false);
const level01 = ref(0); // meter, 0..1
const noiseDb = ref(-60);
const keyHeld = ref(false);

const startDb = computed(() => autoSensitivity.value
  ? Math.max(noiseDb.value + 14, -62)
  : -25 - sensitivity.value * 45);
const threshold01 = computed(() => Math.min(1, Math.max(0, (startDb.value - FLOOR_DB) / RANGE_DB)));

type Listener = (speaking: boolean, level: VoiceLevel) => void;
const listeners = new Set<Listener>();
let voiceLevel: VoiceLevel = 2;
function announce() { for (const l of listeners) l(speaking.value, voiceLevel); }

function setSpeaking(next: boolean) {
  if (speaking.value === next) return;
  speaking.value = next;
  announce();
}

// ── Microphone ───────────────────────────────────────────────────────
let audioCtx: AudioContext | null = null;
let stream: MediaStream | null = null;
let worklet: AudioWorkletNode | null = null;
let rafId: number | null = null;
let above = 0;
let lastVoice = 0;
let smoothDb = -80;
let frame = 0;
let calibrating = 0;

async function loadDevices() {
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    devices.value = all.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications');
  } catch { /* no-op */ }
}

function onLevel(db: number) {
  frame++;
  if (frame % 3 === 0) level01.value = Math.min(1, Math.max(0, (db - FLOOR_DB) / RANGE_DB));
  // Noise floor: follows the quiet moments; first half second = quick calibration.
  if (!speaking.value || mode.value === 'ptt') {
    const k = calibrating > 0 ? 0.3 : db < noiseDb.value ? 0.15 : 0.004;
    noiseDb.value = Math.min(-25, Math.max(-85, noiseDb.value + (db - noiseDb.value) * k));
    if (calibrating > 0) calibrating--;
  }
  smoothDb = smoothDb * 0.7 + db * 0.3;
  const start = startDb.value;
  const nextLevel: VoiceLevel = smoothDb > start + 14 ? 3 : smoothDb > start + 5 ? 2 : 1;
  if (mode.value === 'ptt') {
    if (speaking.value && nextLevel !== voiceLevel) { voiceLevel = nextLevel; announce(); }
    return;
  }
  const now = performance.now();
  // Start: ~85 ms of voice in a row (a click or a knock is shorter, even smeared by the browser's processing).
  above = db > start ? above + 1 : 0;
  if (!speaking.value) {
    if (above >= START_FRAMES && calibrating === 0) { lastVoice = now; voiceLevel = nextLevel; setSpeaking(true); }
    return;
  }
  if (db > start - 6) lastVoice = now;
  if (now - lastVoice > HANGOVER_MS) { above = 0; setSpeaking(false); return; }
  if (nextLevel !== voiceLevel) { voiceLevel = nextLevel; announce(); }
}

async function openMic(): Promise<void> {
  if (micActive.value) return;
  micError.value = null;
  const base: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId.value ? { ...base, deviceId: { exact: deviceId.value } } : base,
      });
    } catch (e) {
      // The chosen microphone is unplugged: the system's default one.
      if (!deviceId.value || (e as DOMException).name === 'NotAllowedError') throw e;
      stream = await navigator.mediaDevices.getUserMedia({ audio: base });
    }
  } catch (e) {
    micError.value = (e as DOMException).name === 'NotAllowedError' ? 'denied' : 'missing';
    return;
  }
  audioCtx = new AudioContext();
  const source = audioCtx.createMediaStreamSource(stream);
  const high = audioCtx.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 250;
  const low = audioCtx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 3500;
  source.connect(high).connect(low);
  above = 0; frame = 0; calibrating = 24; noiseDb.value = -60; smoothDb = -80;
  try {
    const url = URL.createObjectURL(new Blob([LEVEL_WORKLET], { type: 'application/javascript' }));
    await audioCtx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    worklet = new AudioWorkletNode(audioCtx, 'noctaris-voice-level');
    // Silent sink: the graph must reach the destination for the worklet to run.
    const mute = audioCtx.createGain();
    mute.gain.value = 0;
    low.connect(worklet).connect(mute).connect(audioCtx.destination);
    worklet.port.onmessage = (e: MessageEvent<number>) => onLevel(e.data);
  } catch {
    // No AudioWorklet (old browser): an analyser read on animation frames.
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    low.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const tick = () => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i]! * buf[i]!;
      const rms = Math.sqrt(sum / buf.length);
      onLevel(rms > 1e-7 ? 20 * Math.log10(rms) : -140);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }
  micActive.value = true;
  await loadDevices(); // names only readable once allowed
}

function closeMic() {
  if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
  if (worklet) { worklet.port.onmessage = null; worklet.disconnect(); worklet = null; }
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  void audioCtx?.close().catch(() => undefined);
  audioCtx = null;
  micActive.value = false;
  level01.value = 0;
}

/** A context created without a gesture starts suspended: the first click / key wakes it up. */
function resumeAudio() {
  if (audioCtx?.state === 'suspended') void audioCtx.resume().catch(() => undefined);
}

// ── Push-to-talk keys ────────────────────────────────────────────────
let releaseTimer: ReturnType<typeof setTimeout> | null = null;
let recording: ((code: string) => void) | null = null;

function isTyping(el: EventTarget | null): boolean {
  const e = el as HTMLElement | null;
  return !!e && (e.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.tagName));
}

function press() {
  if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = null; }
  if (keyHeld.value) return;
  keyHeld.value = true;
  if (enabled.value && mode.value === 'ptt') setSpeaking(true);
}
function release() {
  if (!keyHeld.value) return;
  keyHeld.value = false;
  if (releaseTimer) clearTimeout(releaseTimer);
  releaseTimer = setTimeout(() => { releaseTimer = null; if (mode.value === 'ptt') setSpeaking(false); }, PTT_RELEASE_MS);
}

function onKeyDown(e: KeyboardEvent) {
  resumeAudio();
  if (recording) {
    e.preventDefault();
    e.stopPropagation();
    if (e.code !== 'Escape') recording(e.code);
    recording = null;
    return;
  }
  if (!enabled.value || mode.value !== 'ptt' || e.code !== pttCode.value || isTyping(e.target)) return;
  // The talk key is not also a HUD shortcut while held.
  e.preventDefault();
  e.stopPropagation();
  if (!e.repeat) press();
}
function onKeyUp(e: KeyboardEvent) {
  if (e.code === pttCode.value) release();
}
function onPointerDown(e: PointerEvent) {
  resumeAudio();
  if (e.button !== 3 && e.button !== 4) return;
  const code = `Mouse${e.button}`;
  if (recording) { e.preventDefault(); recording(code); recording = null; return; }
  if (enabled.value && mode.value === 'ptt' && code === pttCode.value) { e.preventDefault(); press(); }
}
function onPointerUp(e: PointerEvent) {
  if (`Mouse${e.button}` === pttCode.value) release();
}
function onBlur() { release(); }
function onDeviceChange() { void loadDevices(); }

let attached = 0;
function attach() {
  if (attached++ > 0) return;
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('pointerup', onPointerUp, true);
  window.addEventListener('blur', onBlur);
  navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);
  void loadDevices();
}
function detach() {
  if (--attached > 0) return;
  window.removeEventListener('keydown', onKeyDown, true);
  window.removeEventListener('keyup', onKeyUp, true);
  window.removeEventListener('pointerdown', onPointerDown, true);
  window.removeEventListener('pointerup', onPointerUp, true);
  window.removeEventListener('blur', onBlur);
  navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
}

// ── Actions ──────────────────────────────────────────────────────────
async function start(): Promise<void> {
  enabled.value = true;
  write(LS.on, 'true');
  await openMic();
  // Automatic mode needs the microphone; push-to-talk works without it (level = normal).
  if (!micActive.value && mode.value === 'auto') { enabled.value = false; write(LS.on, 'false'); }
}

function stop() {
  enabled.value = false;
  write(LS.on, 'false');
  release();
  setSpeaking(false);
  closeMic();
}

/** Leaving the game page: the microphone is released, the setting is kept for next time. */
function suspend() {
  release();
  setSpeaking(false);
  closeMic();
}

function toggle(): Promise<void> | void {
  return enabled.value ? stop() : start();
}

/** Back on the game page: the voice comes back on if it was on and the microphone is already allowed. */
async function restore(): Promise<void> {
  if (!enabled.value || micActive.value) return;
  try {
    const status = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    if (status && status.state !== 'granted') { enabled.value = false; return; }
  } catch { /* no Permissions API: try anyway */ }
  await openMic();
  if (!micActive.value && mode.value === 'auto') enabled.value = false;
}

async function setDevice(id: string) {
  deviceId.value = id;
  write(LS.device, id);
  if (micActive.value) {
    const wasSpeaking = speaking.value;
    closeMic();
    await openMic();
    if (wasSpeaking && mode.value === 'auto') setSpeaking(false);
  }
}

async function setMode(next: VoiceMode) {
  mode.value = next;
  write(LS.mode, next);
  setSpeaking(next === 'ptt' ? keyHeld.value && enabled.value : false);
  // Automatic detection needs the microphone (push-to-talk could run without it).
  if (next === 'auto' && enabled.value && !micActive.value) {
    await openMic();
    if (!micActive.value) { enabled.value = false; write(LS.on, 'false'); }
  }
}

function setAutoSensitivity(on: boolean) { autoSensitivity.value = on; write(LS.auto, String(on)); }
function setSensitivity(v: number) { sensitivity.value = v; write(LS.sens, String(v)); }

/** Waits for the next key (or mouse side button) to become the talk key. Escape cancels. */
function recordPttKey(): Promise<string | null> {
  return new Promise((resolve) => {
    recording = (code) => { pttCode.value = code; write(LS.ptt, code); resolve(code); };
    setTimeout(() => { if (recording) { recording = null; resolve(null); } }, 8000);
  });
}
function cancelRecording() { recording = null; }

/** Readable name of a talk key ("T", "Espace", "Souris 4"). */
export function pttKeyLabel(code: string, t: (k: string, p?: Record<string, unknown>) => string): string {
  if (code.startsWith('Mouse')) return t('game.voice.mouseButton', { n: Number(code.slice(5)) + 1 });
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return t('game.voice.space');
  return code.replace(/^(Numpad|Arrow)/, '$1 ');
}

export function useVoiceInput() {
  return {
    // settings
    enabled, mode, pttCode, autoSensitivity, sensitivity, deviceId,
    // state
    devices, micActive, micError, speaking, level01, threshold01, keyHeld,
    // actions
    start, stop, suspend, toggle, restore, setDevice, setMode, setAutoSensitivity, setSensitivity,
    recordPttKey, cancelRecording, attach, detach,
    onChange(listener: Listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}
