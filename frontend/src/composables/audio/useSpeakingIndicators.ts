import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { realtime } from 'src/boot/realtime';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import session from 'src/plugin/localStorage';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { useVoiceInput, type VoiceLevel } from 'src/composables/audio/useVoiceInput';
import { playerColor } from 'src/utils/playerColor';

/** Ring of a speaking token: the speaker's colour and their voice level (1 soft … 3 loud). */
export interface SpeakingRing { color: string; level: number }

/** At most one "speaking" message every 150 ms (the hub drops them under 100 ms). */
const SEND_INTERVAL_MS = 150;

/**
 * Who is speaking (party panel + sonar ring on their token) and our own voice, sent on the level
 * being viewed. Must be called during the page's setup (keys, microphone and messages are released
 * on unmount).
 */
export function useSpeakingIndicators() {
  const campaign = CampaignStore();
  const map = MapStore();
  const tokenStore = TokenStore();
  const voice = useVoiceInput();

  const speakingUserIds = ref<Set<string>>(new Set());
  const speakingTokenIds = ref<Map<string, SpeakingRing>>(new Map()); // tokenId → ring
  const userToken = new Map<string, string>(); // userId → tokenId

  function onSpeakingChanged(userId: string, tokenId: string, speaking: boolean, level = 2): void {
    const nextUsers = new Set(speakingUserIds.value);
    const nextTokens = new Map(speakingTokenIds.value);
    const previous = userToken.get(userId);
    if (previous) nextTokens.delete(previous);
    userToken.delete(userId);
    if (speaking) {
      nextUsers.add(userId);
      if (tokenId) {
        nextTokens.set(tokenId, { color: playerColor(campaign.currentPlayers, userId), level });
        userToken.set(userId, tokenId);
      }
    } else {
      nextUsers.delete(userId);
    }
    speakingUserIds.value = nextUsers;
    speakingTokenIds.value = nextTokens;
  }

  /** Token that wears the ring: the selected one on this level, else the speaker's first token here. */
  function speakerTokenId(stageId: string): string {
    const onStage = tokenStore.tokensByStage[stageId] ?? [];
    const selected = tokenStore.selected.tokenId;
    if (selected && onStage.some((tk) => tk.id === selected)) return selected;
    const userId = session.getUser()?.id;
    return onStage.find((tk) => userId && tk.character?.owner?.id === userId)?.id ?? '';
  }

  // ── Sending (throttled, last state always delivered) ────────────────
  let speakingOn: string | null = null; // level the current speech was announced on
  let level: VoiceLevel = 2;
  let lastSent = 0;
  let trailing: ReturnType<typeof setTimeout> | null = null;

  function flush() {
    trailing = null;
    if (!speakingOn) return;
    lastSent = performance.now();
    void realtime.sendSpeaking(speakingOn, speakerTokenId(speakingOn), level).catch(() => undefined);
  }
  function sendSpeaking() {
    const wait = SEND_INTERVAL_MS - (performance.now() - lastSent);
    if (wait <= 0) flush();
    else trailing ??= setTimeout(flush, wait);
  }

  function startSpeaking() {
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    speakingOn = stageId;
    sendSpeaking();
  }
  function stopSpeaking() {
    if (trailing) { clearTimeout(trailing); trailing = null; }
    if (speakingOn) void realtime.sendStoppedSpeaking(speakingOn).catch(() => undefined);
    speakingOn = null;
  }

  const offVoice = voice.onChange((speaking, voiceLevel) => {
    level = voiceLevel;
    if (!speaking) { stopSpeaking(); return; }
    if (speakingOn) sendSpeaking(); // louder / softer
    else startSpeaking();
  });

  // Another level: our speech moves there; the others' speech belonged to the old one.
  watch(() => map.currentStage?.id, (id) => {
    speakingUserIds.value = new Set();
    speakingTokenIds.value = new Map();
    userToken.clear();
    if (!speakingOn || id === speakingOn) return;
    stopSpeaking();
    if (voice.speaking.value) startSpeaking();
  });

  // Selecting another token mid-sentence: the ring follows.
  watch(() => tokenStore.selected.tokenId, () => { if (speakingOn) sendSpeaking(); });

  // Microphone refused / missing when turned on.
  watch(voice.micError, (err) => {
    if (err === 'denied') notify.errorNotify(t('game.connectedPlayers.micDenied'));
    else if (err === 'missing') notify.errorNotify(t('game.voice.micMissing'));
  });

  onMounted(() => {
    voice.attach();
    void voice.restore();
  });
  // Leaving the game page releases the microphone (the setting stays remembered).
  onBeforeUnmount(() => {
    offVoice();
    stopSpeaking();
    voice.detach();
    voice.suspend();
  });

  return { speakingUserIds, speakingTokenIds, onSpeakingChanged, toggleVoice: () => void voice.toggle() };
}
