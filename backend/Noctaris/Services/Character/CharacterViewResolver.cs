using Noctaris.DTOs.Map;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Services.Access;

namespace Noctaris.Services.CharacterService
{
    /// <summary>
    /// Version of a character a campaign uses. <see cref="Link"/> is set only when that campaign turned
    /// the sync off: its copy is then the one read and written. Otherwise the character itself
    /// (reference version, shared by the origin and every synced campaign).
    /// </summary>
    public sealed record CharacterVersion(Character Character, CampaignCharacter? Link)
    {
        public ICharacterSplitFields Fields => Link is null ? Character : Link;
    }

    /// <summary>
    /// The single place that decides which version of a shared character a campaign sees (see
    /// documents/feature-personnages-partages.md). No other code picks between Character and
    /// CampaignCharacter for the splittable fields.
    /// </summary>
    public interface ICharacterViewResolver
    {
        Task<CharacterVersion> ForCampaignAsync(Character character, Guid campaignId);
        /// <summary>Campaigns that use this version: its link's one, or the origin and every synced link.</summary>
        Task<List<Guid>> CampaignIdsAsync(CharacterVersion version);
        /// <summary>Saves the version that was changed (the link, or the character).</summary>
        Task SaveAsync(CharacterVersion version);

        /// <summary>DTOs sent to a campaign: its version, its Actors folder, IsSynced.</summary>
        Task ApplyAsync(IEnumerable<CharacterDto> characters, Guid campaignId);
        Task ApplyToTokensAsync(IEnumerable<TokenDto> tokens, Guid campaignId);
        Task ApplyToStageTokensAsync(IEnumerable<TokenDto> tokens, Guid stageId);
    }

    public class CharacterViewResolver : ICharacterViewResolver
    {
        private readonly ICharacterRepository _characters;
        private readonly ICampaignAccessService _access;

        public CharacterViewResolver(ICharacterRepository characters, ICampaignAccessService access)
        {
            _characters = characters;
            _access = access;
        }

        public async Task<CharacterVersion> ForCampaignAsync(Character character, Guid campaignId)
        {
            if (character.Campaign != null && character.Campaign.Id == campaignId)
                return new CharacterVersion(character, null);
            var link = await _characters.FetchLinkAsync(character.Id, campaignId);
            return new CharacterVersion(character, link is { IsSynced: false } ? link : null);
        }

        public async Task<List<Guid>> CampaignIdsAsync(CharacterVersion version)
        {
            if (version.Link != null) return new List<Guid> { version.Link.CampaignId };
            var links = await _characters.FetchLinksByCharacterAsync(version.Character.Id);
            return links.Where(l => l.IsSynced).Select(l => l.CampaignId).Prepend(version.Character.Campaign.Id).ToList();
        }

        public async Task SaveAsync(CharacterVersion version)
        {
            if (version.Link != null)
                await _characters.UpdateLinkAsync(version.Link);
            else
                await _characters.UpdateCharacterAsync(version.Character);
        }

        public async Task ApplyAsync(IEnumerable<CharacterDto> characters, Guid campaignId)
        {
            var list = characters.ToList();
            if (list.Count == 0) return;
            var links = await _characters.FetchLinksByCampaignAsync(campaignId);
            var campaigns = await _characters.FetchCampaignsOfAsync(list.Select(d => d.Id));
            foreach (var dto in list)
            {
                if (campaigns.TryGetValue(dto.Id, out var of))
                    dto.Campaigns = of.Select(c => new CharacterCampaignDto { Id = c.Id, Name = c.Name, IsOrigin = c.IsOrigin }).ToList();
                if (!links.TryGetValue(dto.Id, out var link))
                {
                    dto.IsSynced = true;
                    continue;
                }
                // Added from another campaign: this campaign's Actors folder, and its copy when unsynced.
                dto.FolderId = link.FolderId;
                dto.IsSynced = link.IsSynced;
                if (!link.IsSynced)
                    CharacterSplitFields.Copy(link, dto);
            }
        }

        public async Task ApplyToTokensAsync(IEnumerable<TokenDto> tokens, Guid campaignId)
        {
            var list = tokens.Where(t => t.Character != null).ToList();
            if (list.Count == 0) return;
            var links = await _characters.FetchUnsyncedLinksAsync(campaignId, list.Select(t => t.Character!.Id));
            if (links.Count == 0) return;
            foreach (var token in list)
            {
                if (links.TryGetValue(token.Character!.Id, out var link))
                    CharacterSplitFields.Copy(link, token.Character);
            }
        }

        public async Task ApplyToStageTokensAsync(IEnumerable<TokenDto> tokens, Guid stageId)
        {
            var campaignId = await _access.GetCampaignIdForStageAsync(stageId);
            if (campaignId is Guid id)
                await ApplyToTokensAsync(tokens, id);
        }
    }
}
