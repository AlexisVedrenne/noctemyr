using Noctaris.DTOs.Combat;
using Noctaris.Entities;
using Noctaris.Helpers;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Services.Access;

namespace Noctaris.Services.Combat
{
    /// <summary>
    /// Hidden HP. "Players see HP" off (campaign settings, combat tab) or a participant's own flag: players never
    /// receive those HP (filtering on screen protects nothing). GMs get everything; a player gets the
    /// HP of their own characters in answers to them, none in the players' group broadcasts (their
    /// sheet carries them).
    /// </summary>
    public sealed class CombatHpVisibility
    {
        private readonly ICampaignRepository _campaigns;
        private readonly ICampaignAccessService _access;

        public CombatHpVisibility(ICampaignRepository campaigns, ICampaignAccessService access)
        {
            _campaigns = campaigns;
            _access = access;
        }

        public async Task<bool> HpHiddenAsync(Guid campaignId)
            => !CampaignSettingsHelper.Parse(await _campaigns.GetSettingsJsonAsync(campaignId)).Combat.ShowHpToPlayers;

        /// <summary>Whether <paramref name="viewerId"/> (null = the players' group) may not see this participant's HP.</summary>
        private static bool HidesHp(CombatParticipant p, bool hidden, Guid? viewerId)
            => (hidden || !p.HpVisible) && (viewerId is not Guid viewer || p.Character?.Owner?.Id != viewer);

        public static CombatParticipantDto WithoutHp(CombatParticipantDto p) => new()
        {
            Id = p.Id,
            CombatSessionId = p.CombatSessionId,
            TokenId = p.TokenId,
            CharacterId = p.CharacterId,
            Name = p.Name,
            Initiative = p.Initiative,
            CurrentHp = 0,
            MaxHp = 0,
            HpVisible = false,
            Order = p.Order,
        };

        /// <summary>The session as players see it, or null when nothing is hidden (everyone gets the same).</summary>
        public static CombatSessionDto? PlayersView(CombatSession session, CombatSessionDto dto, bool hidden, Guid? viewerId = null)
        {
            var masked = session.Participants.Where(p => HidesHp(p, hidden, viewerId)).Select(p => p.Id).ToHashSet();
            if (masked.Count == 0) return null;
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
                Participants = dto.Participants.Select(p => masked.Contains(p.Id) ? WithoutHp(p) : p).ToList(),
            };
        }

        /// <summary>Answer to the user who asked: everything for a GM, their own view for a player.</summary>
        public async Task<CombatSessionDto> ForViewerAsync(Guid campaignId, CombatSession session, CombatSessionDto dto, bool hidden, Guid viewerId)
            => await _access.IsGameMasterAsync(campaignId, viewerId) ? dto : PlayersView(session, dto, hidden, viewerId) ?? dto;
    }
}
