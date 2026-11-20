import { onBeforeUnmount, watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { TokenUpdatedPayload } from 'src/interfaces/api/map/tokenUpdatedPayload';

type TokenStoreApi = {
  tokensByStage: Record<string, TokenDto[]>;
  addToken(stageId: string, token: TokenDto): void;
  updateTokenPosition(stageId: string, tokenId: string, x: number, y: number): void;
  updateTokenRotation(stageId: string, tokenId: string, rotation: number): void;
  removeToken(stageId: string, tokenId: string): void;
  selected: { stageId: string | null; tokenId: string | null };
};

export function useRealtimeTokens(getStageId: () => string | null, tokenStore: TokenStoreApi) {
  const clientKey = 'noctaris-client-id';
  function getClientId(): string {
    let id = localStorage.getItem(clientKey);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(clientKey, id);
    }
    return id;
  }
  const clientId = getClientId();
  // console.debug('[RealtimeTokens] setup with clientId', clientId);

  function handleCreated(stageId: string, token: TokenDto, originClientId: string) {
    // // console.debug('[RealtimeTokens] onCreated', { stageId, tokenId: token?.id, originClientId });
    if (originClientId === clientId) return;
    const current = getStageId();
    if (current !== stageId) {
      // // console.debug('[RealtimeTokens] skip create: stage mismatch', { current, stageId });
      return;
    }
    if (current !== stageId) return;
    // Avoid duplicates
    const arr = tokenStore.tokensByStage[stageId] || [];
    if (!arr.find((t) => t.id === token.id)) tokenStore.addToken(stageId, token);
  }
  function handleUpdated(
    stageId: string,
    payload: TokenUpdatedPayload,
    originClientId: string,
  ) {
    // console.debug('[RealtimeTokens] onUpdated', { stageId, payload, originClientId });
    if (originClientId === clientId) return;
    const current = getStageId();
    if (current !== stageId) {
      // // console.debug('[RealtimeTokens] skip update: stage mismatch', { current, stageId });
      return;
    }
    tokenStore.updateTokenPosition(stageId, payload.id, payload.positionX, payload.positionY);
    tokenStore.updateTokenRotation(stageId, payload.id, payload.rotation ?? 0);
  }
  function handleDeleted(stageId: string, tokenId: string, originClientId: string) {
    // // console.debug('[RealtimeTokens] onDeleted', { stageId, tokenId, originClientId });
    if (originClientId === clientId) return;
    const current = getStageId();
    if (current !== stageId) {
      // // console.debug('[RealtimeTokens] skip delete: stage mismatch', { current, stageId });
      return;
    }
    tokenStore.removeToken(stageId, tokenId);
    if (tokenStore.selected.stageId === stageId && tokenStore.selected.tokenId === tokenId) {
      tokenStore.selected.stageId = null;
      tokenStore.selected.tokenId = null;
    }
  }

  realtime.setHandlers({
    onTokenCreated: handleCreated,
    onTokenUpdated: handleUpdated,
    onTokenDeleted: handleDeleted,
  });

  // manage stage group membership
  async function join() {
    const id = getStageId();
    if (id) {
      // console.debug('[RealtimeTokens] joinStage', id);
      await realtime.joinStage(id);
    }
  }
  async function leave(prevId: string | null) {
    if (prevId) {
      // console.debug('[RealtimeTokens] leaveStage', prevId);
      await realtime.leaveStage(prevId);
    }
  }

  let lastStage: string | null = null;
  watch(
    () => getStageId(),
    async (stage) => {
      if (stage === lastStage) return;
      await leave(lastStage);
      lastStage = stage;
      await join();
    },
    { immediate: true },
  );

  onBeforeUnmount(async () => {
    if (lastStage) {
      // console.debug('[RealtimeTokens] unmount leaveStage', lastStage);
      await realtime.leaveStage(lastStage);
    }
  });
}
