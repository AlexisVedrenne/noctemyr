import { ref } from 'vue';
import { realtime } from 'src/boot/realtime';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { useMicDetection } from 'src/composables/useMicDetection';

/**
 * Who is speaking (players panel + sonar ring on their token) and the local mic toggle
 * that broadcasts SendSpeaking / SendStoppedSpeaking for the selected token.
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

  function handleToggleMic(): void {
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    toggleMicDetection(
      () => void realtime.sendSpeaking(stageId, tokenStore.selected.tokenId ?? ''),
      () => void realtime.sendStoppedSpeaking(stageId),
    );
  }

  return {
    speakingUserIds, speakingTokenIds, onSpeakingChanged,
    micEnabled, availableDevices, selectedDeviceId, setDevice, handleToggleMic,
  };
}
