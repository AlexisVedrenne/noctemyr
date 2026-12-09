import { ref } from 'vue';

const RMS_THRESHOLD = 15;
const SILENCE_DELAY_MS = 500;
const LS_DEVICE_KEY = 'noctaris_mic_device_id';

export function useMicDetection() {
  const micEnabled = ref(false);
  const availableDevices = ref<MediaDeviceInfo[]>([]);
  const selectedDeviceId = ref<string>(localStorage.getItem(LS_DEVICE_KEY) ?? '');

  let audioCtx: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let rafId: number | null = null;
  let silenceTimer: ReturnType<typeof setTimeout> | null = null;
  let speaking = false;
  let savedOnSpeaking: (() => void) | null = null;
  let savedOnSilence: (() => void) | null = null;
  let savedOnError: (() => void) | undefined;

  async function loadDevices(): Promise<void> {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      availableDevices.value = all.filter((d) => d.kind === 'audioinput');
    } catch { /* no-op */ }
  }

  /** `onError`: microphone refused or missing (the toggle stays off). */
  async function enable(onSpeaking: () => void, onSilence: () => void, onError?: () => void): Promise<void> {
    savedOnSpeaking = onSpeaking;
    savedOnSilence = onSilence;
    savedOnError = onError;
    try {
      const audioConstraint: MediaTrackConstraints | boolean = selectedDeviceId.value
        ? { deviceId: { ideal: selectedDeviceId.value } }
        : true;
      stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint, video: false });
      audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);

      function tick() {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i]! * data[i]!;
        const rms = Math.sqrt(sum / data.length);

        if (rms > RMS_THRESHOLD) {
          if (!speaking) {
            speaking = true;
            onSpeaking();
          }
          if (silenceTimer !== null) { clearTimeout(silenceTimer); silenceTimer = null; }
        } else if (speaking && silenceTimer === null) {
          silenceTimer = setTimeout(() => {
            speaking = false;
            silenceTimer = null;
            onSilence();
          }, SILENCE_DELAY_MS);
        }

        rafId = requestAnimationFrame(tick);
      }

      rafId = requestAnimationFrame(tick);
      micEnabled.value = true;
      // Labels only available after permission granted
      await loadDevices();
    } catch {
      micEnabled.value = false;
      onError?.();
    }
  }

  function disable(onSilence?: () => void): void {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    if (silenceTimer !== null) { clearTimeout(silenceTimer); silenceTimer = null; }
    if (speaking && onSilence) onSilence();
    speaking = false;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    audioCtx?.close().catch(() => undefined);
    audioCtx = null;
    micEnabled.value = false;
  }

  function toggle(onSpeaking: () => void, onSilence: () => void, onError?: () => void): void {
    if (micEnabled.value) disable(onSilence);
    else void enable(onSpeaking, onSilence, onError);
  }

  async function setDevice(deviceId: string): Promise<void> {
    selectedDeviceId.value = deviceId;
    localStorage.setItem(LS_DEVICE_KEY, deviceId);
    if (micEnabled.value && savedOnSpeaking && savedOnSilence) {
      disable(savedOnSilence);
      await enable(savedOnSpeaking, savedOnSilence, savedOnError);
    }
  }

  return { micEnabled, availableDevices, selectedDeviceId, toggle, setDevice };
}
