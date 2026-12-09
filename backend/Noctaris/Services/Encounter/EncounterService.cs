using AutoMapper;
using Noctaris.DTOs.Encounter;
using Noctaris.DTOs.Map;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.EncounterRepo;
using Noctaris.Repositories.MapRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.Access;
using Noctaris.Services.Realtime;
using Noctaris.Services.InventoryService;

namespace Noctaris.Services.Encounter
{
    public class EncounterService : IEncounterService
    {
        private readonly IEncounterRepository _repo;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;
        private readonly ICampaignAccessService _access;
        private readonly IMapRepository _maps;
        private readonly ICharacterRepository _characters;
        private readonly ITokenRepository _tokens;
        private readonly IInventoryService _inventory;

        public EncounterService(IEncounterRepository repo, IMapper mapper, IRealtimeNotifier realtime,
            ICampaignAccessService access, IMapRepository maps, ICharacterRepository characters, ITokenRepository tokens,
            IInventoryService inventory)
        {
            _inventory = inventory;
            _repo = repo;
            _mapper = mapper;
            _realtime = realtime;
            _access = access;
            _maps = maps;
            _characters = characters;
            _tokens = tokens;
        }

        /// <summary>
        /// Loads a template of <paramref name="campaignId"/> (404 for a template of another campaign, so the
        /// campaign in the route is the one changed) and checks the user is its GM.
        /// </summary>
        private async Task<EncounterTemplate> LoadTemplateAsGmAsync(Guid campaignId, Guid templateId, Guid userId)
        {
            var template = await _repo.FetchByIdAsync(templateId);
            if (template is null || template.CampaignId != campaignId)
                throw new AppException("Template introuvable.", 404);

            await _access.EnsureGameMasterAsync(campaignId, userId);
            return template;
        }

        /// <summary>A template only references characters of its own campaign.</summary>
        private async Task EnsureEntriesInCampaignAsync(Guid campaignId, IEnumerable<CreateEncounterTemplateEntryDto> entries)
        {
            if (!await _characters.AllInCampaignAsync(entries.Select(e => e.CharacterId), campaignId))
                throw new AppException("Personnage introuvable dans cette campagne.", 400);
        }

        public async Task<IEnumerable<EncounterTemplateDto>> GetByCampaignAsync(Guid campaignId, Guid requestingUserId)
        {
            await _access.EnsureGameMasterAsync(campaignId, requestingUserId);
            var templates = await _repo.FetchByCampaignIdAsync(campaignId);
            return _mapper.Map<IEnumerable<EncounterTemplateDto>>(templates);
        }

        public async Task<EncounterTemplateDto> CreateAsync(Guid campaignId, Guid requestingUserId, CreateEncounterTemplateDto dto)
        {
            await _access.EnsureGameMasterAsync(campaignId, requestingUserId);
            await EnsureEntriesInCampaignAsync(campaignId, dto.Entries);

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

        public async Task<EncounterTemplateDto> UpdateAsync(Guid campaignId, Guid templateId, Guid requestingUserId, CreateEncounterTemplateDto dto)
        {
            var template = await LoadTemplateAsGmAsync(campaignId, templateId, requestingUserId);
            await EnsureEntriesInCampaignAsync(campaignId, dto.Entries);

            template.Name = dto.Name;

            var newEntries = dto.Entries.Select(e => new EncounterTemplateEntry
            {
                Id = Guid.NewGuid(),
                TemplateId = templateId,
                CharacterId = e.CharacterId,
                OffsetX = e.OffsetX,
                OffsetY = e.OffsetY,
                Count = Math.Max(1, e.Count),
            }).ToList();

            var updated = await _repo.UpdateAsync(template, newEntries);
            var reloaded = await _repo.FetchByIdAsync(updated.Id)
                ?? throw new AppException("Erreur lors de la mise à jour.", 500);

            return _mapper.Map<EncounterTemplateDto>(reloaded);
        }

        public async Task DeleteAsync(Guid campaignId, Guid templateId, Guid requestingUserId)
        {
            await LoadTemplateAsGmAsync(campaignId, templateId, requestingUserId);
            await _repo.DeleteAsync(templateId);
        }

        public async Task<IEnumerable<TokenDto>> SpawnAsync(Guid campaignId, Guid templateId, Guid requestingUserId, SpawnEncounterDto dto, string clientId)
        {
            var template = await LoadTemplateAsGmAsync(campaignId, templateId, requestingUserId);

            // Tokens only land on a stage of the template's campaign.
            var stage = await _maps.FetchMapStageAsync(dto.StageId);
            if (stage is null || stage.Map?.Campaign?.Id != campaignId)
                throw new AppException("Scène introuvable dans cette campagne.", 400);

            // Templates saved before the entry check could still point at another campaign's characters.
            if (!await _characters.AllInCampaignAsync(template.Entries.Select(e => e.CharacterId), campaignId))
                throw new AppException("Personnage introuvable dans cette campagne.", 400);

            var gridSize = stage.Map?.GridSize ?? 80;

            var characters = await _characters.FetchByIdsAsync(template.Entries.Select(e => e.CharacterId));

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

                    newTokens.Add(token);
                }
            }

            var loaded = await _tokens.CreateTokensAsync(newTokens);
            // Tokens with their own inventory start from a copy of their character's.
            foreach (var group in loaded.GroupBy(t => t.Character.Id))
                await _inventory.CopyTemplateToTokensAsync(group.First().Character, group.Select(t => t.Id));

            var spawnedTokens = new List<TokenDto>();
            foreach (var token in loaded)
            {
                var tokenDto = _mapper.Map<TokenDto>(token);
                await _realtime.BroadcastTokenCreated(dto.StageId.ToString(), tokenDto, clientId);
                spawnedTokens.Add(tokenDto);
            }

            return spawnedTokens;
        }
    }
}
