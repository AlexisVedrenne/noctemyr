import { ref, watch, onBeforeUnmount } from 'vue';
import { realtime } from 'src/boot/realtime';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import session from 'src/plugin/localStorage';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { useMicDetection } from 'src/composables/useMicDetection';

/**
 * Who is speaking (players panel + sonar ring on their token) and the local mic toggle
 * that broadcasts SendSpeaking / SendStoppedSpeaking on the level being viewed.
 * Must be called during the page's setup (stops the mic on unmount).
 */
export function useSpeakingIndicators() {
  const campaign = CampaignStore();
  const map = MapStore();
  const tokenStore = TokenStore();

  const speakingUserIds = ref<Set<string>>(new Set());
  const speakingTokenIds = ref<Map<string, string>>(new Map()); // tokenId → color
  const _speakingUserTokenMap = ref<Map<string, string>>(new Map()); // userId → tokenId

  function onSpeakingChanged(userId: string, tokenId: string, speaking: boolean): void {
    const nextUsers = new Set(speakingUserIds.value);
    const nextTokens = new Map(speakingTokenIds.value);
    const nextUserTokenMap = new Map(_speakingUserTokenMap.value);
    if (speaking) {
      nextUsers.add(userId);
      const previous = nextUserTokenMap.get(userId);
      if (previous) nextTokens.delete(previous);
      nextUserTokenMap.delete(userId);
      if (tokenId) {
        const color = campaign.currentPlayers.find((p) => p.id === userId)?.color ?? '#4ade80';
        nextTokens.set(tokenId, color);
        nextUserTokenMap.set(userId, tokenId);
      }
    } else {
      nextUsers.delete(userId);
      const tid = nextUserTokenMap.get(userId);
      if (tid) nextTokens.delete(tid);
      nextUserTokenMap.delete(userId);
    }
    speakingUserIds.value = nextUsers;
    speakingTokenIds.value = nextTokens;
    _speakingUserTokenMap.value = nextUserTokenMap;
  }

  const { micEnabled, availableDevices, selectedDeviceId, toggle: toggleMicDetection, setDevice } = useMicDetection();

  /** Token that wears the ring: the selected one on this level, else the speaker's first token here. */
  function speakerTokenId(stageId: string): string {
    const onStage = tokenStore.tokensByStage[stageId] ?? [];
    const selected = tokenStore.selected.tokenId;
    if (selected && onStage.some((tk) => tk.id === selected)) return selected;
    const userId = session.getUser()?.id;
    return onStage.find((tk) => userId && tk.character?.owner?.id === userId)?.id ?? '';
  }

  // Level the current speech was announced on (null = silent).
  let speakingOn: string | null = null;

  function startSpeaking() {
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    speakingOn = stageId;
    void realtime.sendSpeaking(stageId, speakerTokenId(stageId));
  }

  function stopSpeaking() {
    if (speakingOn) void realtime.sendStoppedSpeaking(speakingOn);
    speakingOn = null;
  }

  // Changing level while speaking: stop on the old one, carry on on the new one.
  watch(() => map.currentStage?.id, (id) => {
    if (!speakingOn || id === speakingOn) return;
    stopSpeaking();
    startSpeaking();
  });

  function handleToggleMic(): void {
    toggleMicDetection(startSpeaking, stopSpeaking, () => notify.errorNotify(t('game.connectedPlayers.micDenied')));
  }

  // Leaving the game page releases the microphone.
  onBeforeUnmount(() => { if (micEnabled.value) toggleMicDetection(startSpeaking, stopSpeaking); });

  return {
    speakingUserIds, speakingTokenIds, onSpeakingChanged,
    micEnabled, availableDevices, selectedDeviceId, setDevice, handleToggleMic,
  };
}
