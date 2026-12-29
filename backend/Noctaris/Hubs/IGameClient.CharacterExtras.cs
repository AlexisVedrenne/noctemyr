using Noctaris.DTOs.CharacterNote;
using Noctaris.DTOs.QuickAction;

namespace Noctaris.Hubs
{
    // What users add around a character.
    public partial interface IGameClient
    {
        // Private notes: GMs + their author only.
        Task CharacterNoteSaved(string campaignId, CharacterNoteDto note, string originClientId);
        Task CharacterNoteDeleted(string campaignId, string characterId, string noteId, string originClientId);
        // Shortcuts are personal: sent to their user only (their other screens).
        Task QuickActionsChanged(string campaignId, string characterId, List<QuickActionDto> actions, string originClientId);
    }
}
