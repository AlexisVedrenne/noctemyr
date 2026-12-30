using Microsoft.EntityFrameworkCore;
using Noctaris.DTOs.CharacterNote;
using Noctaris.DTOs.Inventory;
using Noctaris.DTOs.QuickAction;
using Noctaris.DTOs.World;
using Noctaris.Hubs;

namespace Noctaris.Services.Realtime
{
    // Characters, their notes and their inventory.
    public sealed partial class RealtimeNotifier
    {
        public async Task BroadcastCharacterCreated(string campaignId, CharacterDto character, string originClientId)
            => await ToCampaignSplit(campaignId, character, await _playersViews.OfAsync(Guid.Parse(campaignId), character), (c, ch) => c.CharacterCreated(campaignId, ch, originClientId));

        public async Task BroadcastCharacterUpdated(string campaignId, CharacterDto payload, string originClientId)
        {
            await InvalidateCampaignStagesAsync(campaignId);
            await ToCampaignSplit(campaignId, payload, await _playersViews.OfAsync(Guid.Parse(campaignId), payload), (c, ch) => c.CharacterUpdated(campaignId, ch, originClientId));
            await _sight.CharacterChangedAsync(Guid.Parse(campaignId), payload);
        }

        public async Task BroadcastCharacterDeleted(string campaignId,  string characterId, string originClientId)
        {
            await InvalidateCampaignStagesAsync(campaignId);
            await _hub.Clients.Group(GroupName("campaign",campaignId)).CharacterDeleted(campaignId, characterId, originClientId);
            await _sight.ReloadCampaignAsync(Guid.Parse(campaignId));
        }

        // What a GM's character carries goes to the GMs only, like its sheet. (A removal tells nothing: only ids.)
        private async Task<IGameClient> InventoryReadersAsync(string campaignId, string characterId)
            => _hub.Clients.Group(Guid.TryParse(characterId, out var id) && await _context.Characters.AnyAsync(c => c.Id == id && c.Owner != null)
                ? HubGroups.Campaign(campaignId) : HubGroups.CampaignGm(campaignId));

        public async Task BroadcastInventoryItemAdded(string campaignId, string characterId, InventoryItemDto item, string originClientId)
            => await (await InventoryReadersAsync(campaignId, characterId)).InventoryItemAdded(campaignId, characterId, item, originClientId);

        public async Task BroadcastInventoryItemUpdated(string campaignId, string characterId, InventoryItemDto item, string originClientId)
            => await (await InventoryReadersAsync(campaignId, characterId)).InventoryItemUpdated(campaignId, characterId, item, originClientId);

        public Task BroadcastInventoryItemRemoved(string campaignId, string characterId, string itemId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).InventoryItemRemoved(campaignId, characterId, itemId, originClientId);

        public Task BroadcastInventoryItemGiven(string campaignId, string fromCharacterId, string toCharacterId, InventoryItemDto item, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).InventoryItemGiven(campaignId, fromCharacterId, toCharacterId, item, originClientId);

        // Private notes go to the GMs and their author only.
        public async Task BroadcastCharacterNoteSaved(string campaignId, CharacterNoteDto note, string originClientId, bool authorIsGm)
        {
            if (note.IsShared)
            {
                await _hub.Clients.Group(HubGroups.Campaign(campaignId)).CharacterNoteSaved(campaignId, note, originClientId);
                return;
            }
            // It may have just been made private: the players drop it (no content sent), then the GMs and
            // its author get it (sent after, so the author ends up with the note).
            await _hub.Clients.Group(HubGroups.CampaignPlayers(campaignId))
                .CharacterNoteDeleted(campaignId, note.CharacterId.ToString(), note.Id.ToString(), originClientId);
            await _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).CharacterNoteSaved(campaignId, note, originClientId);
            // A GM author already got it with the GMs.
            if (!authorIsGm)
                await _hub.Clients.Group(HubGroups.User(note.AuthorId.ToString())).CharacterNoteSaved(campaignId, note, originClientId);
        }

        public Task BroadcastCharacterNoteDeleted(string campaignId, string characterId, string noteId, string originClientId)
            => _hub.Clients.Group(HubGroups.Campaign(campaignId)).CharacterNoteDeleted(campaignId, characterId, noteId, originClientId);

        public Task BroadcastQuickActionsChanged(Guid userId, string campaignId, string characterId, List<QuickActionDto> actions, string originClientId)
            => _hub.Clients.Group(HubGroups.User(userId.ToString())).QuickActionsChanged(campaignId, characterId, actions, originClientId);
    }
}
