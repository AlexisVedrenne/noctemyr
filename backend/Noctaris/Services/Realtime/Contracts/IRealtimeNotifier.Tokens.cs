using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.Token;
using Noctaris.Entities;
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.Realtime
{
    // Tokens and their conditions.
    public partial interface IRealtimeNotifier
    {
        Task BroadcastTokenCreated(string stageId, TokenDto token, string originClientId);
        Task BroadcastTokenUpdated(string stageId, TokenUpdatedPayload payload, string originClientId);
        Task BroadcastTokenDeleted(string stageId, string tokenId, string originClientId);
        Task BroadcastTokenSheetUpdated(Guid campaignId, Token token, CharacterVersion version, string originClientId);
        Task BroadcastTokenMovedToStage(string campaignId, string sourceStageId, string targetStageId, TokenDto token, string? originClientId);
        Task BroadcastConditionAdded(string stageId, string tokenId, TokenConditionDto condition, string originClientId);
        Task BroadcastConditionRemoved(string stageId, string tokenId, string conditionId, string originClientId);

        /// <summary>A condition definition was created or edited: games in progress update its look and their menus.</summary>
        Task BroadcastConditionDefinitionSaved(ConditionDefinitionDto definition);
        Task BroadcastConditionDefinitionDeleted(Guid definitionId);
    }
}
