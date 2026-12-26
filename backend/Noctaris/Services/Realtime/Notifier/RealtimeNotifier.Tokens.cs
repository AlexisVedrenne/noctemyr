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
        private async Task<TokenDto?> PlayersViewAsync(string stageId, TokenDto token)
        {
            var id = Guid.Parse(stageId);
            var campaignId = await _context.MapStages.Where(s => s.Id == id).Select(s => s.Map.Campaign.Id).SingleAsync();
            return await _playersViews.OfAsync(campaignId, token);
        }

        public async Task BroadcastTokenCreated(string stageId, TokenDto token, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await ToStageSplit(stageId, token, await PlayersViewAsync(stageId, token), (c, t) => c.TokenCreated(stageId, t, originClientId));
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

        public async Task BroadcastTokenSheetUpdated(Guid campaignId, Token token, CharacterVersion version, string originClientId)
        {
            var (stageId, tokenId) = (token.StageId.ToString(), token.Id.ToString());
            await _snapshotCache.InvalidateAsync(stageId);
            if (version.Character.Owner != null)
            {
                await _hub.Clients.Group(HubGroups.Stage(stageId)).TokenSheetUpdated(stageId, tokenId, token.SheetData, originClientId, null);
                return;
            }
            // A GM's character: the players get what their screen shows, never the sheet.
            var publicSheet = await _playersViews.OfSheetAsync(campaignId, token.SheetData, version.Fields.IsBoss);
            await _hub.Clients.Group(HubGroups.StageGm(stageId)).TokenSheetUpdated(stageId, tokenId, token.SheetData, originClientId, null);
            await _hub.Clients.Group(HubGroups.StagePlayers(stageId)).TokenSheetUpdated(stageId, tokenId, null, originClientId, publicSheet);
        }

        public async Task BroadcastTokenMovedToStage(string campaignId, string sourceStageId, string targetStageId, TokenDto token, string? originClientId)
        {
            await _snapshotCache.InvalidateAsync(sourceStageId);
            await _snapshotCache.InvalidateAsync(targetStageId);
            await ToCampaignSplit(campaignId, token, await _playersViews.OfAsync(Guid.Parse(campaignId), token),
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
