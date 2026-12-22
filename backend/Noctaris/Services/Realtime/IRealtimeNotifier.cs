using Noctaris.DTOs.Combat;
using Noctaris.DTOs.CharacterNote;
using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Inventory;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.MapPin;
using Noctaris.DTOs.Playlist;
using Noctaris.DTOs.Token;
using Noctaris.DTOs.World;
using System.Threading.Tasks;

namespace Noctaris.Services.Realtime
{
    public interface IRealtimeNotifier
    {
        //Token
        Task BroadcastTokenCreated(string stageId, TokenDto token, string originClientId);
        Task BroadcastTokenUpdated(string stageId, TokenUpdatedPayload payload, string originClientId);
        Task BroadcastTokenDeleted(string stageId, string tokenId, string originClientId);
        Task BroadcastTokenSheetUpdated(string stageId, string tokenId, string? sheetData, string originClientId);

        //Character
        Task BroadcastCharacterCreated(string campaignId, CharacterDto character, string originClientId);
        Task BroadcastCharacterUpdated(string campaignId, CharacterDto payload, string originClientId);
        Task BroadcastCharacterDeleted(string campaignId, string characterId, string originClientId);

        //Stage
        Task BroadcastStageCreated(string campaignId,string mapId, MapStageDto stageDto, string originClientId);
        Task BroadcastStageUpdated(string stageId, MapStageDto payload, string originClientId);
        Task BroadcastStageDeleted(string campaignId,string mapId, string stageId, string originClientId);
        Task BroadcastStageActivated(string campaignId, MapStageDto stage, string? originClientId);
        Task BroadcastTokenMovedToStage(string campaignId, string sourceStageId, string targetStageId, TokenDto token, string? originClientId);

        //map
        Task BroadcastMapCreated(string campaignId, MapDto payload, string originClientId);
        Task BroadcastMapUpdated(string campaignId, MapDto payload, string originClientId);
        Task BroadcastMapDeleted(string campaignId, string mapId, string originClientId);

        //Chat
        Task BroadcastMessageCreated(string campaignId, ChatMessageDto message, string originClientId);
        Task BroadcastMessageDeleted(string campaignId, string messageId, string originClientId);
        Task BroadcastPrivateMessage(string senderId, string targetUserId, string campaignId, ChatMessageDto message, string originClientId);
        Task BroadcastSecretRoll(string userId, string campaignId, ChatMessageDto message, string originClientId);
        Task BroadcastSecretRollNotice(string campaignId, ChatMessageDto message, string originClientId);
        /// <summary>Chat message for the campaign GMs, plus its author when the author is not a GM.</summary>
        Task BroadcastGameMasterMessage(string campaignId, string authorId, bool authorIsGm, ChatMessageDto message, string originClientId);
        //Campaign
        Task BroadcastCampaignStatusChanged(string campaignId, string status, string originClientId);
        Task BroadcastCampaignSettingsChanged(string campaignId, string settingsJson, string originClientId);
        Task BroadcastGameSystemConfigChanged(string campaignId, string config, string originClientId);
        Task BroadcastCampaignPlayersChanged(string campaignId);
        /// <summary>A level changed by the weather / day-night sync of its map: its viewers and the campaign GMs.</summary>
        Task BroadcastLevelSynced(string campaignId, string stageId, MapStageDto payload, string originClientId);
        /// <summary>Tells the removed user, then closes their connections to the campaign.</summary>
        Task RevokeCampaignAccessAsync(string campaignId, string userId);
        /// <summary>Tells the user, then closes their connections to the campaign so they rejoin with their new role.</summary>
        Task RefreshCampaignConnectionsAsync(string campaignId, string userId);
        //Journal
        Task BroadcastJournalEntryCreated(string campaignId, JournalEntryDto entry, string originClientId);
        Task BroadcastJournalEntryUpdated(string campaignId, JournalEntryDto entry, string originClientId);
        Task BroadcastJournalEntryDeleted(string campaignId, string entryId, string originClientId);
        //MapPin
        Task BroadcastMapPinCreated(string stageId, MapPinDto pin, string originClientId);
        Task BroadcastMapPinUpdated(string stageId, MapPinDto pin, string originClientId);
        Task BroadcastMapPinDeleted(string stageId, string pinId, string originClientId);
        Task BroadcastMapPinVisibilityChanged(string stageId, MapPinDto pin, string originClientId);
        //Fog
        Task BroadcastFogReset(string stageId);
        //Condition
        Task BroadcastConditionAdded(string stageId, string tokenId, TokenConditionDto condition, string originClientId);
        Task BroadcastConditionRemoved(string stageId, string tokenId, string conditionId, string originClientId);
        /// <summary>A condition definition was created or edited: games in progress update its look and their menus.</summary>
        Task BroadcastConditionDefinitionSaved(ConditionDefinitionDto definition);
        Task BroadcastConditionDefinitionDeleted(Guid definitionId);
        /// <summary>Drops cached stage snapshots whose content changed without a per-token event (condition definition edited).</summary>
        Task InvalidateStageSnapshotsAsync(IEnumerable<string> stageIds);
        /// <summary>Tells the user's open tabs to sign out, then closes their realtime connections.</summary>
        Task DisconnectUserAsync(string userId);
        //Combat
        // playersView: the same data with the HP players may not see removed. Null = everyone gets `session`
        // (campaign group); otherwise the GMs get `session` and the players' group gets `playersView`.
        Task BroadcastCombatStarted(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null);
        Task BroadcastCombatEnded(Guid campaignId, Guid sessionId, string originClientId);
        Task BroadcastCombatParticipantAdded(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null);
        Task BroadcastCombatParticipantUpdated(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null);
        Task BroadcastCombatParticipantRemoved(Guid campaignId, Guid participantId, string originClientId);
        Task BroadcastCombatSessionUpdated(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null);
        Task BroadcastCombatTurnAdvanced(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null);
        //Inventory
        Task BroadcastInventoryItemAdded(string campaignId, string characterId, InventoryItemDto item, string originClientId);
        Task BroadcastInventoryItemUpdated(string campaignId, string characterId, InventoryItemDto item, string originClientId);
        Task BroadcastInventoryItemRemoved(string campaignId, string characterId, string itemId, string originClientId);
        Task BroadcastInventoryItemGiven(string campaignId, string fromCharacterId, string toCharacterId, InventoryItemDto item, string originClientId);
        //Wall
        Task BroadcastWallCreated(string stageId, WallDto wall, string originClientId);
        Task BroadcastWallUpdated(string stageId, WallDto wall, string originClientId);
        Task BroadcastWallDeleted(string stageId, string wallId, string originClientId);
        //Roof (all the stage: the players' weather needs them)
        //Character notes: a private note never reaches the other players
        Task BroadcastCharacterNoteSaved(string campaignId, CharacterNoteDto note, string originClientId, bool authorIsGm);
        Task BroadcastCharacterNoteDeleted(string campaignId, string characterId, string noteId, string originClientId);

        Task BroadcastRoofCreated(string stageId, RoofDto roof, string originClientId);
        Task BroadcastRoofUpdated(string stageId, RoofDto roof, string originClientId);
        Task BroadcastRoofDeleted(string stageId, string roofId, string originClientId);
        //LightSource
        Task BroadcastLightCreated(string stageId, LightSourceDto light, string originClientId);
        Task BroadcastLightUpdated(string stageId, LightSourceDto light, string originClientId);
        Task BroadcastLightDeleted(string stageId, string lightId, string originClientId);
        Task BroadcastTimeOfDayChanged(string stageId, float timeOfDay, string originClientId);
        //Playlist
        Task BroadcastPlaylistPlay(string campaignId, PlaylistTrackDto track, bool loopTrack, bool loopPlaylist, string originClientId);
        Task BroadcastPlaylistStop(string campaignId, string originClientId);
        Task BroadcastPlaylistLoopsChanged(string campaignId, bool loopTrack, bool loopPlaylist, string originClientId);
        //Weather
        Task BroadcastWeatherChanged(string stageId, string weatherType, float intensity, bool soundEnabled, float soundVolume, string originClientId);
    }
}
