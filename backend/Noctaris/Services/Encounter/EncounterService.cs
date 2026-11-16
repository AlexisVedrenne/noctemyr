using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.Encounter;
using Noctaris.DTOs.Map;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.EncounterRepo;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.Encounter
{
    public class EncounterService : IEncounterService
    {
        private readonly IEncounterRepository _repo;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;
        private readonly NoctarisContext _context;

        public EncounterService(IEncounterRepository repo, IMapper mapper, IRealtimeNotifier realtime, NoctarisContext context)
        {
            _repo = repo;
            _mapper = mapper;
            _realtime = realtime;
            _context = context;
        }

        private async Task EnsureIsMjAsync(Guid campaignId, Guid userId)
        {
            var campaign = await _context.Campaigns
                .Include(c => c.World).ThenInclude(w => w.Owner)
                .SingleOrDefaultAsync(c => c.Id == campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);

            if (campaign.World?.Owner?.Id == userId) return;

            var role = await _context.CampaignRoles
                .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId);

            if (role?.Name != CampaignRole.GameMaster)
                throw new AppException("Accès réservé au maître de jeu.", 403);
        }

        public async Task<IEnumerable<EncounterTemplateDto>> GetByCampaignAsync(Guid campaignId, Guid requestingUserId)
        {
            await EnsureIsMjAsync(campaignId, requestingUserId);
            var templates = await _repo.FetchByCampaignIdAsync(campaignId);
            return _mapper.Map<IEnumerable<EncounterTemplateDto>>(templates);
        }

        public async Task<EncounterTemplateDto> CreateAsync(Guid campaignId, Guid requestingUserId, CreateEncounterTemplateDto dto)
        {
            await EnsureIsMjAsync(campaignId, requestingUserId);

            var template = new EncounterTemplate
            {
                Id = Guid.NewGuid(),
                CampaignId = campaignId,
                Name = dto.Name,
                Entries = dto.Entries.Select(e => new EncounterTemplateEntry
                {
                    Id = Guid.NewGuid(),
                    CharacterId = e.CharacterId,
                    OffsetX = e.OffsetX,
                    OffsetY = e.OffsetY,
                    Count = Math.Max(1, e.Count),
                }).ToList(),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(template);
            var reloaded = await _repo.FetchByIdAsync(created.Id)
                ?? throw new AppException("Erreur lors de la création du template.", 500);

            return _mapper.Map<EncounterTemplateDto>(reloaded);
        }

        public async Task<EncounterTemplateDto> UpdateAsync(Guid templateId, Guid requestingUserId, CreateEncounterTemplateDto dto)
        {
            var template = await _repo.FetchByIdAsync(templateId)
                ?? throw new AppException("Template introuvable.", 404);

            await EnsureIsMjAsync(template.CampaignId, requestingUserId);

            template.Name = dto.Name;

            _context.EncounterTemplateEntries.RemoveRange(template.Entries);

            template.Entries = dto.Entries.Select(e => new EncounterTemplateEntry
            {
                Id = Guid.NewGuid(),
                TemplateId = templateId,
                CharacterId = e.CharacterId,
                OffsetX = e.OffsetX,
                OffsetY = e.OffsetY,
                Count = Math.Max(1, e.Count),
            }).ToList();

            var updated = await _repo.UpdateAsync(template);
            var reloaded = await _repo.FetchByIdAsync(updated.Id)
                ?? throw new AppException("Erreur lors de la mise à jour.", 500);

            return _mapper.Map<EncounterTemplateDto>(reloaded);
        }

        public async Task DeleteAsync(Guid templateId, Guid requestingUserId)
        {
            var template = await _repo.FetchByIdAsync(templateId)
                ?? throw new AppException("Template introuvable.", 404);

            await EnsureIsMjAsync(template.CampaignId, requestingUserId);
            await _repo.DeleteAsync(templateId);
        }

        public async Task<IEnumerable<TokenDto>> SpawnAsync(Guid templateId, Guid requestingUserId, SpawnEncounterDto dto, string clientId)
        {
            var template = await _repo.FetchByIdAsync(templateId)
                ?? throw new AppException("Template introuvable.", 404);

            await EnsureIsMjAsync(template.CampaignId, requestingUserId);

            var stage = await _context.MapStages
                .Include(s => s.Map)
                .SingleOrDefaultAsync(s => s.Id == dto.StageId)
                ?? throw new AppException("Stage introuvable.", 404);

            var gridSize = stage.Map?.GridSize ?? 80;

            var characterIds = template.Entries.Select(e => e.CharacterId).ToHashSet();
            var characters = await _context.Characters
                .Where(c => characterIds.Contains(c.Id))
                .ToDictionaryAsync(c => c.Id);

            // All tokens are saved in one SaveChanges (all-or-nothing), then broadcast.
            var newTokens = new List<Token>();

            foreach (var entry in template.Entries)
            {
                if (!characters.TryGetValue(entry.CharacterId, out var character))
                    throw new AppException($"Personnage {entry.CharacterId} introuvable.", 404);

                var count = Math.Max(1, entry.Count);
                var cellW = (float)(character.TokenWidthCells * gridSize);
                var cellH = (float)(character.TokenHeightCells * gridSize);
                (float x, float y)[] subFormation =
                [
                    (0, 0), (cellW, 0), (-cellW, 0), (0, cellH), (0, -cellH),
                    (cellW, cellH), (-cellW, cellH), (cellW, -cellH), (-cellW, -cellH),
                ];

                for (int i = 0; i < count; i++)
                {
                    var (subX, subY) = subFormation[i % subFormation.Length];

                    var token = new Token
                    {
                        Id = Guid.NewGuid(),
                        Character = character,
                        Stage = stage,
                        StageId = dto.StageId,
                        PositionX = dto.OriginX + entry.OffsetX + subX,
                        PositionY = dto.OriginY + entry.OffsetY + subY,
                        Rotation = 0,
                        // Perso non lié : chaque token spawné a sa propre copie de la fiche.
                        SheetData = character.TokensShareSheet ? null : character.SheetData,
                        CreatedAt = DateTime.UtcNow,
                        UpdatedAt = DateTime.UtcNow,
                    };

                    _context.Tokens.Add(token);
                    newTokens.Add(token);
                }
            }

            await _context.SaveChangesAsync();

            var ids = newTokens.Select(t => t.Id).ToList();
            var loaded = await _context.Tokens
                .Include(t => t.Character).ThenInclude(c => c.Type)
                .Include(t => t.Stage)
                .Where(t => ids.Contains(t.Id))
                .ToDictionaryAsync(t => t.Id);

            var spawnedTokens = new List<TokenDto>();
            foreach (var id in ids)
            {
                var tokenDto = _mapper.Map<TokenDto>(loaded[id]);
                await _realtime.BroadcastTokenCreated(dto.StageId.ToString(), tokenDto, clientId);
                spawnedTokens.Add(tokenDto);
            }

            return spawnedTokens;
        }
    }
}
