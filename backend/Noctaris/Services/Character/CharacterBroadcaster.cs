using Noctaris.Entities;
using Noctaris.Mappers;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.CharacterService
{
    /// <summary>Tells campaigns that a character changed, each with the version it uses.</summary>
    public sealed class CharacterBroadcaster
    {
        private readonly ICharacterViewResolver _views;
        private readonly IRealtimeNotifier _realtime;

        public CharacterBroadcaster(ICharacterViewResolver views, IRealtimeNotifier realtime)
        {
            _views = views;
            _realtime = realtime;
        }

        /// <summary>
        /// Sends the character to each campaign as that campaign sees it (its version, its Actors
        /// folder). Also invalidates their stage snapshots (BroadcastCharacterUpdated does).
        /// </summary>
        public async Task SendUpdatedAsync(Character character, IEnumerable<Guid> campaignIds, string? originClientId)
        {
            foreach (var campaignId in campaignIds.Distinct())
            {
                var dto = character.ToCharacterDto();
                await _views.ApplyAsync([dto], campaignId);
                await _realtime.BroadcastCharacterUpdated(campaignId.ToString(), dto, originClientId ?? string.Empty);
            }
        }
    }
}
