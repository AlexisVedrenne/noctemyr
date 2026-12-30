using Noctaris.DTOs.Combat;
using Noctaris.Entities;
using Noctaris.Helpers;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Services.Access;
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.Combat
{
    /// <summary>
    /// Hidden HP. "Players see HP" off (campaign settings, combat tab) or a participant's own flag: players never
    /// receive those HP (filtering on screen protects nothing). GMs get everything; a player gets the
    /// HP of their own characters in answers to them, none in the players' group broadcasts (their
    /// sheet carries them). A character whose name is hidden is "???" for the players (HiddenNames).
    /// </summary>
    public sealed class CombatHpVisibility
    {
        private readonly ICampaignRepository _campaigns;
        private readonly ICampaignAccessService _access;
        private readonly ICharacterRepository _characters;

        public CombatHpVisibility(ICampaignRepository campaigns, ICampaignAccessService access, ICharacterRepository characters)
        {
            _characters = characters;
            _campaigns = campaigns;
            _access = access;
        }

        public async Task<bool> HpHiddenAsync(Guid campaignId)
            => !CampaignSettingsHelper.Parse(await _campaigns.GetSettingsJsonAsync(campaignId)).Combat.ShowHpToPlayers;

        /// <summary>Whether <paramref name="viewerId"/> (null = the players' group) may not see this participant's HP.</summary>
        private static bool HidesHp(CombatParticipant p, bool hidden, Guid? viewerId)
            => (hidden || !p.HpVisible) && (viewerId is not Guid viewer || p.Character?.Owner?.Id != viewer);

        /// <summary>Participants whose name is hidden from the players, and those who are bosses, in the version of their character this campaign uses.</summary>
        private async Task<(HashSet<Guid> HiddenNames, HashSet<Guid> Bosses)> MarksAsync(Guid campaignId, IEnumerable<CombatParticipant> participants)
        {
            var list = participants.Where(p => p.Character != null && p.Character.Owner == null).ToList();
            if (list.Count == 0) return ([], []);
            var copies = await _characters.FetchUnsyncedLinksAsync(campaignId, list.Select(p => p.Character!.Id));
            ICharacterSplitFields Of(CombatParticipant p) => copies.TryGetValue(p.Character!.Id, out var copy) ? copy : p.Character;
            return (list.Where(p => HiddenNames.Hides(Of(p).HideNameForPlayers, hasOwner: false)).Select(p => p.Id).ToHashSet(),
                list.Where(p => Of(p).IsBoss).Select(p => p.Id).ToHashSet());
        }

        public async Task<HashSet<Guid>> HiddenNamesAsync(Guid campaignId, IEnumerable<CombatParticipant> participants)
            => (await MarksAsync(campaignId, participants)).HiddenNames;

        private static CombatParticipantDto View(CombatParticipantDto p, bool withoutHp, bool withoutName, bool isBoss) => new()
        {
            Id = p.Id,
            CombatSessionId = p.CombatSessionId,
            TokenId = p.TokenId,
            CharacterId = p.CharacterId,
            Name = withoutName ? HiddenNames.Mask : p.Name,
            Initiative = p.Initiative,
            CurrentHp = withoutHp ? 0 : p.CurrentHp,
            MaxHp = withoutHp ? 0 : p.MaxHp,
            HpVisible = !withoutHp && p.HpVisible,
            HpPercent = withoutHp && isBoss && p.MaxHp > 0
                ? (int)Math.Clamp(Math.Round(100.0 * p.CurrentHp / p.MaxHp, MidpointRounding.AwayFromZero), 0, 100) : null,
            Order = p.Order,
        };

        /// <summary>One participant as players see it, or null when nothing is hidden.</summary>
        public async Task<CombatParticipantDto?> PlayersViewAsync(Guid campaignId, CombatParticipant participant, CombatParticipantDto dto)
        {
            var withoutHp = !participant.HpVisible || await HpHiddenAsync(campaignId);
            var (names, bosses) = await MarksAsync(campaignId, [participant]);
            return withoutHp || names.Count > 0 ? View(dto, withoutHp, names.Count > 0, bosses.Count > 0) : null;
        }

        /// <summary>The session as players see it, or null when nothing is hidden (everyone gets the same).</summary>
        public async Task<CombatSessionDto?> PlayersViewAsync(CombatSession session, CombatSessionDto dto, bool hidden, Guid? viewerId = null)
        {
            var masked = session.Participants.Where(p => HidesHp(p, hidden, viewerId)).Select(p => p.Id).ToHashSet();
            var (names, bosses) = await MarksAsync(session.CampaignId, session.Participants);
            if (masked.Count == 0 && names.Count == 0) return null;
            return new CombatSessionDto
            {
                Id = dto.Id,
                CampaignId = dto.CampaignId,
                MapStageId = dto.MapStageId,
                Status = dto.Status,
                CurrentTurnIndex = dto.CurrentTurnIndex,
                RoundNumber = dto.RoundNumber,
                CreatedAt = dto.CreatedAt,
                UpdatedAt = dto.UpdatedAt,
                Participants = dto.Participants.Select(p => masked.Contains(p.Id) || names.Contains(p.Id) ? View(p, masked.Contains(p.Id), names.Contains(p.Id), bosses.Contains(p.Id)) : p).ToList(),
            };
        }

        /// <summary>Answer to the user who asked: everything for a GM, their own view for a player.</summary>
        public async Task<CombatSessionDto> ForViewerAsync(Guid campaignId, CombatSession session, CombatSessionDto dto, bool hidden, Guid viewerId)
            => await _access.IsGameMasterAsync(campaignId, viewerId) ? dto : await PlayersViewAsync(session, dto, hidden, viewerId) ?? dto;
    }
}
