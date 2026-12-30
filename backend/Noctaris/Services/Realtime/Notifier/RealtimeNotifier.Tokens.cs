using Microsoft.EntityFrameworkCore;
using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.Token;
using Noctaris.Entities;
using Noctaris.Hubs;
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.Realtime
{
    // Tokens and their conditions.
    public sealed partial class RealtimeNotifier
    {
        public async Task BroadcastTokenCreated(string stageId, TokenDto token, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(HubGroups.StageGm(stageId)).TokenCreated(stageId, token, originClientId);
            await _sight.TokenAddedAsync(stageId, token);
        }

        public async Task BroadcastTokenUpdated(string stageId, TokenUpdatedPayload payload, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(HubGroups.StageGm(stageId)).TokenUpdated(stageId, payload, originClientId);
            await _sight.TokenMovedAsync(stageId, payload, originClientId);
        }

        public async Task BroadcastTokenDeleted(string stageId, string tokenId, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(HubGroups.StageGm(stageId)).TokenDeleted(stageId, tokenId, originClientId);
            await _sight.TokenRemovedAsync(stageId, Guid.Parse(tokenId));
        }

        public async Task BroadcastTokenSheetUpdated(Guid campaignId, Token token, CharacterVersion version, string originClientId)
        {
            var (stageId, tokenId) = (token.StageId.ToString(), token.Id.ToString());
            await _snapshotCache.InvalidateAsync(stageId);
            if (version.Character.Owner != null)
            {
                await _hub.Clients.Group(HubGroups.StageGm(stageId)).TokenSheetUpdated(stageId, tokenId, token.SheetData, originClientId, null);
                await _sight.SendToSeersAsync(stageId, token.Id, c => c.TokenSheetUpdated(stageId, tokenId, token.SheetData, originClientId, null));
                return;
            }
            // A GM's character: the players get what their screen shows, never the sheet.
            var publicSheet = await _playersViews.OfSheetAsync(campaignId, token.SheetData, version.Fields.IsBoss);
            await _hub.Clients.Group(HubGroups.StageGm(stageId)).TokenSheetUpdated(stageId, tokenId, token.SheetData, originClientId, null);
            await _sight.SendToSeersAsync(stageId, token.Id, c => c.TokenSheetUpdated(stageId, tokenId, null, originClientId, publicSheet));
        }

        public async Task BroadcastTokenMovedToStage(string campaignId, string sourceStageId, string targetStageId, TokenDto token, string? originClientId)
        {
            await _snapshotCache.InvalidateAsync(sourceStageId);
            await _snapshotCache.InvalidateAsync(targetStageId);
            var origin = originClientId ?? string.Empty;
            await _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).TokenMovedToStage(campaignId, sourceStageId, targetStageId, token, origin);
            // Its player follows it there. For the others it leaves a level, and comes into another, if they see it.
            if (token.Character?.Owner is { } owner)
                await _hub.Clients.Group(HubGroups.User(owner.Id.ToString())).TokenMovedToStage(campaignId, sourceStageId, targetStageId, token, origin);
            await _sight.TokenRemovedAsync(sourceStageId, token.Id);
            await _sight.TokenAddedAsync(targetStageId, token);
        }

        public async Task BroadcastConditionAdded(string stageId, string tokenId, TokenConditionDto condition, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(HubGroups.StageGm(stageId)).ConditionAdded(stageId, tokenId, condition, originClientId);
            await _sight.SendToSeersAsync(stageId, Guid.Parse(tokenId), c => c.ConditionAdded(stageId, tokenId, condition, originClientId));
        }

        public async Task BroadcastConditionRemoved(string stageId, string tokenId, string conditionId, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(HubGroups.StageGm(stageId)).ConditionRemoved(stageId, tokenId, conditionId, originClientId);
            await _sight.SendToSeersAsync(stageId, Guid.Parse(tokenId), c => c.ConditionRemoved(stageId, tokenId, conditionId, originClientId));
        }

        // Definitions are global (not secret, no campaign): every open connection gets them.
        public Task BroadcastConditionDefinitionSaved(ConditionDefinitionDto definition)
            => _hub.Clients.All.ConditionDefinitionSaved(definition);

        public Task BroadcastConditionDefinitionDeleted(Guid definitionId)
            => _hub.Clients.All.ConditionDefinitionDeleted(definitionId.ToString());
    }
}
