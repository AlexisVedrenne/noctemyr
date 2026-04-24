using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.Combat;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CombatRepo;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.Combat
{
    public class CombatService : ICombatService
    {
        private readonly ICombatRepository _repo;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;
        private readonly NoctarisContext _context;

        public CombatService(ICombatRepository repo, IMapper mapper, IRealtimeNotifier realtime, NoctarisContext context)
        {
            _repo = repo;
            _mapper = mapper;
            _realtime = realtime;
            _context = context;
        }

        private async Task EnsureIsMjAsync(Guid campaignId, Guid userId)
        {
            var campaign = await _context.Campaigns
                .Include(c => c.World)
                    .ThenInclude(w => w.Owner)
                .SingleOrDefaultAsync(c => c.Id == campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);

            if (campaign.World?.Owner?.Id == userId)
                return;

            var role = await _context.CampaignRoles
                .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId);

            if (role?.Name != CampaignRole.GameMaster)
                throw new AppException("Accès réservé au maître de jeu.", 403);
        }

        public async Task<CombatSessionDto?> GetActiveSessionAsync(Guid campaignId)
        {
            var session = await _repo.FetchActiveByCampaignIdAsync(campaignId);
            return session is null ? null : _mapper.Map<CombatSessionDto>(session);
        }

        public async Task<CombatSessionDto> StartSessionAsync(Guid campaignId, Guid requestingUserId, CreateCombatSessionDto dto, string clientId)
        {
            await EnsureIsMjAsync(campaignId, requestingUserId);

            var existing = await _repo.FetchActiveByCampaignIdAsync(campaignId);
            if (existing != null)
                throw new AppException("Un combat est déjà en cours pour cette campagne.", 409);

            var session = new CombatSession
            {
                Id = Guid.NewGuid(),
                CampaignId = campaignId,
                MapStageId = dto.MapStageId,
                Status = CombatStatus.Active,
                CurrentTurnIndex = 0,
                RoundNumber = 1,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(session);
            var result = _mapper.Map<CombatSessionDto>(created);
            await _realtime.BroadcastCombatStarted(campaignId, result, clientId);
            return result;
        }

        public async Task EndSessionAsync(Guid sessionId, Guid requestingUserId, string clientId)
        {
            var session = await _repo.FetchByIdAsync(sessionId)
                ?? throw new AppException("Session de combat introuvable.", 404);

            await EnsureIsMjAsync(session.CampaignId, requestingUserId);

            session.Status = CombatStatus.Ended;
            await _repo.UpdateAsync(session);
            await _realtime.BroadcastCombatEnded(session.CampaignId, sessionId, clientId);
        }

        public async Task<CombatParticipantDto> AddParticipantAsync(Guid sessionId, Guid requestingUserId, AddCombatParticipantDto dto, string clientId)
        {
            var session = await _repo.FetchByIdAsync(sessionId)
                ?? throw new AppException("Session de combat introuvable.", 404);

            await EnsureIsMjAsync(session.CampaignId, requestingUserId);

            if (session.Status != CombatStatus.Active)
                throw new AppException("La session de combat n'est plus active.", 409);

            var maxOrder = session.Participants.Any()
                ? session.Participants.Max(p => p.Order)
                : -1;

            var participant = new CombatParticipant
            {
                Id = Guid.NewGuid(),
                CombatSessionId = sessionId,
                CharacterId = dto.CharacterId,
                Name = dto.Name,
                Initiative = dto.Initiative,
                CurrentHp = dto.CurrentHp,
                MaxHp = dto.MaxHp,
                HpVisible = dto.HpVisible,
                Order = maxOrder + 1,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            var created = await _repo.AddParticipantAsync(participant);
            var result = _mapper.Map<CombatParticipantDto>(created);
            await _realtime.BroadcastCombatParticipantAdded(session.CampaignId, result, clientId);
            return result;
        }

        public async Task<CombatParticipantDto> UpdateParticipantAsync(Guid sessionId, Guid participantId, Guid requestingUserId, UpdateCombatParticipantDto dto, string clientId)
        {
            var session = await _repo.FetchByIdAsync(sessionId)
                ?? throw new AppException("Session de combat introuvable.", 404);

            await EnsureIsMjAsync(session.CampaignId, requestingUserId);

            if (session.Status != CombatStatus.Active)
                throw new AppException("La session de combat n'est plus active.", 409);

            var participant = await _repo.FetchParticipantByIdAsync(participantId)
                ?? throw new AppException("Participant introuvable.", 404);

            if (participant.CombatSessionId != sessionId)
                throw new AppException("Ce participant n'appartient pas à cette session.", 400);

            if (dto.Name != null) participant.Name = dto.Name;
            if (dto.Initiative.HasValue) participant.Initiative = dto.Initiative.Value;
            if (dto.CurrentHp.HasValue) participant.CurrentHp = dto.CurrentHp.Value;
            if (dto.MaxHp.HasValue) participant.MaxHp = dto.MaxHp.Value;
            if (dto.HpVisible.HasValue) participant.HpVisible = dto.HpVisible.Value;
            if (dto.Order.HasValue) participant.Order = dto.Order.Value;

            var updated = await _repo.UpdateParticipantAsync(participant);
            var result = _mapper.Map<CombatParticipantDto>(updated);
            await _realtime.BroadcastCombatParticipantUpdated(session.CampaignId, result, clientId);
            return result;
        }

        public async Task RemoveParticipantAsync(Guid sessionId, Guid participantId, Guid requestingUserId, string clientId)
        {
            var session = await _repo.FetchByIdAsync(sessionId)
                ?? throw new AppException("Session de combat introuvable.", 404);

            await EnsureIsMjAsync(session.CampaignId, requestingUserId);

            if (session.Status != CombatStatus.Active)
                throw new AppException("La session de combat n'est plus active.", 409);

            var participant = await _repo.FetchParticipantByIdAsync(participantId)
                ?? throw new AppException("Participant introuvable.", 404);

            if (participant.CombatSessionId != sessionId)
                throw new AppException("Ce participant n'appartient pas à cette session.", 400);

            await _repo.DeleteParticipantAsync(participantId);
            await _realtime.BroadcastCombatParticipantRemoved(session.CampaignId, participantId, clientId);
        }

        public async Task<CombatSessionDto> JoinWithTokenAsync(Guid sessionId, Guid requestingUserId, JoinCombatDto dto, string clientId)
        {
            try
            {
                var session = await _context.CombatSessions
                    .Include(s => s.Participants)
                    .FirstOrDefaultAsync(s => s.Id == sessionId)
                    ?? throw new AppException("Session de combat introuvable.", 404);

                if (session.Status != CombatStatus.Active)
                    throw new AppException("La session de combat n'est plus active.", 409);

                var token = await _context.Tokens
                    .Include(t => t.Character).ThenInclude(c => c!.Owner)
                    .SingleOrDefaultAsync(t => t.Id == dto.TokenId)
                    ?? throw new AppException("Token introuvable.", 404);

                bool isOwner = token.Character?.Owner?.Id == requestingUserId;
                if (!isOwner)
                {
                    var campaign = await _context.Campaigns
                        .Include(c => c.World).ThenInclude(w => w!.Owner)
                        .SingleOrDefaultAsync(c => c.Id == session.CampaignId);

                    bool isWorldOwner = campaign?.World?.Owner?.Id == requestingUserId;

                    var role = await _context.CampaignRoles
                        .FirstOrDefaultAsync(r => r.CampaignId == session.CampaignId && r.UserId == requestingUserId);

                    bool isMJ = isWorldOwner || role?.Name == CampaignRole.GameMaster;

                    if (!isMJ)
                        throw new AppException("Ce token ne vous appartient pas ou vous n'avez pas les droits nécessaires.", 403);
                }

                if (session.Participants.Any(p => p.TokenId == dto.TokenId))
                    throw new AppException("Ce token participe déjà au combat.", 409);

                int insertPos = session.Participants.Count(p => p.Initiative > dto.Initiative);

                await _context.Database.ExecuteSqlInterpolatedAsync($@"
    UPDATE ""CombatParticipants""
    SET ""Order"" = ""Order"" + 1
    WHERE ""CombatSessionId"" = {sessionId}
    AND ""Order"" >= {insertPos}
");

                await _context.Entry(session)
                    .Collection(s => s.Participants)
                    .LoadAsync();

                if (session.Participants.Count > 0 && session.CurrentTurnIndex >= insertPos)
                    session.CurrentTurnIndex++;

                var participant = new CombatParticipant
                {
                    Id = Guid.NewGuid(),
                    CombatSessionId = sessionId,
                    TokenId = dto.TokenId,
                    CharacterId = token.Character?.Id,
                    Name = token.Character?.Name ?? "Inconnu",
                    Initiative = dto.Initiative,
                    CurrentHp = 0,
                    MaxHp = 0,
                    HpVisible = true,
                    Order = insertPos,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                };

                _context.CombatParticipants.Add(participant);

                session.UpdatedAt = DateTime.UtcNow;

                await _context.SaveChangesAsync();

                var updatedSession = _mapper.Map<CombatSessionDto>(session);
                await _realtime.BroadcastCombatSessionUpdated(session.CampaignId, updatedSession, clientId);

                return updatedSession;
            }
            catch (DbUpdateConcurrencyException)
            {
                throw new AppException(
                    "Le combat a changé pendant l'action. Réessayez.",
                    409
                );
            }
            catch (DbUpdateException ex)
            {
                throw new AppException(
                    $"Erreur base de données : {ex.InnerException?.Message ?? ex.Message}",
                    500
                );
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new AppException(
                    $"Erreur inattendue : {ex.Message}",
                    500
                );
            }
        }

        public async Task<CombatSessionDto> AdvanceTurnAsync(Guid sessionId, Guid requestingUserId, string clientId)
        {
            var session = await _repo.FetchByIdAsync(sessionId)
                ?? throw new AppException("Session de combat introuvable.", 404);

            await EnsureIsMjAsync(session.CampaignId, requestingUserId);

            if (session.Status != CombatStatus.Active)
                throw new AppException("La session de combat n'est plus active.", 409);

            var participantCount = session.Participants.Count;

            if (participantCount == 0)
                throw new AppException("Aucun participant dans cette session.", 400);

            session.CurrentTurnIndex++;
            if (session.CurrentTurnIndex >= participantCount)
            {
                session.CurrentTurnIndex = 0;
                session.RoundNumber++;
            }

            var updated = await _repo.UpdateAsync(session);
            var result = _mapper.Map<CombatSessionDto>(updated);
            await _realtime.BroadcastCombatTurnAdvanced(session.CampaignId, result, clientId);
            return result;
        }
    }
}
