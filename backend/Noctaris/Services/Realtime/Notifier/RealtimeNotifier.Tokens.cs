using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.Token;
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.Realtime
{
    // Tokens and their conditions.
    public sealed partial class RealtimeNotifier
    {
        public async Task BroadcastTokenCreated(string stageId, TokenDto token, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await ToStageSplit(stageId, token, HiddenNames.PlayersView(token), (c, t) => c.TokenCreated(stageId, t, originClientId));
        }

        public async Task BroadcastTokenUpdated(string stageId, TokenUpdatedPayload payload, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).TokenUpdated(stageId, payload, originClientId);
        }

        public async Task BroadcastTokenDeleted(string stageId, string tokenId, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).TokenDeleted(stageId, tokenId, originClientId);
        }

        public async Task BroadcastTokenSheetUpdated(string stageId, string tokenId, string? sheetData, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).TokenSheetUpdated(stageId, tokenId, sheetData, originClientId);
        }

        public async Task BroadcastTokenMovedToStage(string campaignId, string sourceStageId, string targetStageId, TokenDto token, string? originClientId)
        {
            await _snapshotCache.InvalidateAsync(sourceStageId);
            await _snapshotCache.InvalidateAsync(targetStageId);
            await ToCampaignSplit(campaignId, token, HiddenNames.PlayersView(token),
                (c, t) => c.TokenMovedToStage(campaignId, sourceStageId, targetStageId, t, originClientId ?? string.Empty));
        }

        public async Task BroadcastConditionAdded(string stageId, string tokenId, TokenConditionDto condition, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).ConditionAdded(stageId, tokenId, condition, originClientId);
        }

        public async Task BroadcastConditionRemoved(string stageId, string tokenId, string conditionId, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).ConditionRemoved(stageId, tokenId, conditionId, originClientId);
        }

        // Definitions are global (not secret, no campaign): every open connection gets them.
        public Task BroadcastConditionDefinitionSaved(ConditionDefinitionDto definition)
            => _hub.Clients.All.ConditionDefinitionSaved(definition);

        public Task BroadcastConditionDefinitionDeleted(Guid definitionId)
            => _hub.Clients.All.ConditionDefinitionDeleted(definitionId.ToString());
    }
}
