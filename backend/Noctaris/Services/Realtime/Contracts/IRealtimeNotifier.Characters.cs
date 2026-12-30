using Noctaris.DTOs.CharacterNote;
using Noctaris.DTOs.Inventory;
using Noctaris.DTOs.QuickAction;
using Noctaris.DTOs.World;

namespace Noctaris.Services.Realtime
{
    // Characters, their notes and their inventory.
    public partial interface IRealtimeNotifier
    {
        Task BroadcastCharacterCreated(string campaignId, CharacterDto character, string originClientId);
        Task BroadcastCharacterUpdated(string campaignId, CharacterDto payload, string originClientId);
        Task BroadcastCharacterDeleted(string campaignId, string characterId, string originClientId);
        Task BroadcastInventoryItemAdded(string campaignId, string characterId, InventoryItemDto item, string originClientId);
        Task BroadcastInventoryItemUpdated(string campaignId, string characterId, InventoryItemDto item, string originClientId);
        Task BroadcastInventoryItemRemoved(string campaignId, string characterId, string itemId, string originClientId);
        Task BroadcastInventoryItemGiven(string campaignId, string fromCharacterId, string toCharacterId, InventoryItemDto item, string originClientId);

        // A private note never reaches the other players.
        Task BroadcastCharacterNoteSaved(string campaignId, CharacterNoteDto note, string originClientId, bool authorIsGm);
        Task BroadcastCharacterNoteDeleted(string campaignId, string characterId, string noteId, string originClientId);

        // To the user's own screens only.
        Task BroadcastQuickActionsChanged(Guid userId, string campaignId, string characterId, List<QuickActionDto> actions, string originClientId);
    }
}
