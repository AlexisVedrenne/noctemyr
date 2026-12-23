using Noctaris.GameSystems;
using Noctaris.Mappers;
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
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.Encounter
{
    public class EncounterService : IEncounterService
    {
        /// <summary>Tokens per entry, checked on save and applied again on spawn (older templates).</summary>
        public const int MaxTokensPerEntry = 20;
        private const int MaxNameLength = 100;

        private readonly IEncounterRepository _repo;
        private readonly IRealtimeNotifier _realtime;
        private readonly ICampaignAccessService _access;
        private readonly IMapRepository _maps;
        private readonly ICharacterRepository _characters;
        private readonly ITokenRepository _tokens;
        private readonly IInventoryService _inventory;
        private readonly ICharacterViewResolver _views;
        private readonly GameSystemRegistry _systems;

        public EncounterService(IEncounterRepository repo, IRealtimeNotifier realtime,
            ICampaignAccessService access, IMapRepository maps, ICharacterRepository characters, ITokenRepository tokens,
            IInventoryService inventory, ICharacterViewResolver views, GameSystemRegistry systems)
        {
            _systems = systems;
            _views = views;
            _inventory = inventory;
            _repo = repo;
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

        /// <summary>Name required, 1 to <see cref="MaxTokensPerEntry"/> tokens per entry. Returns the trimmed name.</summary>
        private static string Validate(CreateEncounterTemplateDto dto)
        {
            var name = (dto.Name ?? string.Empty).Trim();
            if (name.Length == 0) throw new AppException("Le nom du modèle est obligatoire.", 400);
            if (name.Length > MaxNameLength) throw new AppException("Le nom ne doit pas dépasser 100 caractères.", 400);
            if (dto.Entries.Any(e => e.Count < 1 || e.Count > MaxTokensPerEntry))
                throw new AppException("Le nombre de jetons par personnage doit être compris entre 1 et 20.", 400);
            return name;
        }

        public async Task<IEnumerable<EncounterTemplateDto>> GetByCampaignAsync(Guid campaignId, Guid requestingUserId)
        {
            await _access.EnsureGameMasterAsync(campaignId, requestingUserId);
            var templates = await _repo.FetchByCampaignIdAsync(campaignId);
            return templates.ToEncounterTemplateDtos();
        }

        public async Task<EncounterTemplateDto> CreateAsync(Guid campaignId, Guid requestingUserId, CreateEncounterTemplateDto dto)
        {
            await _access.EnsureGameMasterAsync(campaignId, requestingUserId);
            var name = Validate(dto);
            await EnsureEntriesInCampaignAsync(campaignId, dto.Entries);

            var template = new EncounterTemplate
            {
                Id = Guid.NewGuid(),
                CampaignId = campaignId,
                Name = name,
                // Offsets are no longer used: the server lays out the tokens on spawn.
                Entries = dto.Entries.Select(e => new EncounterTemplateEntry
                {
                    Id = Guid.NewGuid(),
                    CharacterId = e.CharacterId,
                    Count = e.Count,
                }).ToList(),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(template);
            var reloaded = await _repo.FetchByIdAsync(created.Id)
                ?? throw new AppException("Erreur lors de la création du template.", 500);

            return reloaded.ToEncounterTemplateDto();
        }

        public async Task<EncounterTemplateDto> UpdateAsync(Guid campaignId, Guid templateId, Guid requestingUserId, CreateEncounterTemplateDto dto)
        {
            var template = await LoadTemplateAsGmAsync(campaignId, templateId, requestingUserId);
            var name = Validate(dto);
            await EnsureEntriesInCampaignAsync(campaignId, dto.Entries);

            template.Name = name;

            var newEntries = dto.Entries.Select(e => new EncounterTemplateEntry
            {
                Id = Guid.NewGuid(),
                TemplateId = templateId,
                CharacterId = e.CharacterId,
                Count = e.Count,
            }).ToList();

            var updated = await _repo.UpdateAsync(template, newEntries);
            var reloaded = await _repo.FetchByIdAsync(updated.Id)
                ?? throw new AppException("Erreur lors de la mise à jour.", 500);

            return reloaded.ToEncounterTemplateDto();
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

            var gridSize = stage.Map?.GridSize is > 0 ? stage.Map.GridSize : 80;
            var systemKey = stage.Map?.Campaign?.GameSystemKey;
            var system = systemKey != null && _systems.Has(systemKey) ? _systems.Get(systemKey) : null;

            var characters = await _characters.FetchByIdsAsync(template.Entries.Select(e => e.CharacterId));
            // Version this campaign uses (shared character with the sync off: its own copy).
            var versions = new Dictionary<Guid, CharacterVersion>();
            foreach (var character in characters.Values)
                versions[character.Id] = await _views.ForCampaignAsync(character, campaignId);

            // One footprint per token, in entry order.
            var placed = new List<(Character Character, int W, int H)>();
            foreach (var entry in template.Entries)
            {
                if (!characters.TryGetValue(entry.CharacterId, out var character))
                    throw new AppException("Personnage introuvable dans cette campagne.", 400);

                var look = versions[character.Id].Fields;
                var footprint = (character, EncounterFormation.CellsOf(look.TokenWidthCells),
                    EncounterFormation.CellsOf(look.TokenHeightCells));
                for (int i = 0; i < Math.Clamp(entry.Count, 1, MaxTokensPerEntry); i++)
                    placed.Add(footprint);
            }

            // Compact block on whole cells, centred on the clicked cell, inside the level.
            var (cells, blockW, blockH) = EncounterFormation.Pack(placed.Select(p => (p.W, p.H)).ToList());
            var left = EncounterFormation.Place((int)Math.Floor(dto.OriginX / gridSize), blockW, stage.Width / gridSize);
            var top = EncounterFormation.Place((int)Math.Floor(dto.OriginY / gridSize), blockH, stage.Height / gridSize);

            // All tokens are saved in one SaveChanges (all-or-nothing), then broadcast.
            var newTokens = new List<Token>();
            for (int i = 0; i < placed.Count; i++)
            {
                var character = placed[i].Character;
                var sheet = versions[character.Id].Fields;
                newTokens.Add(new Token
                {
                    Id = Guid.NewGuid(),
                    Character = character,
                    Stage = stage,
                    StageId = dto.StageId,
                    PositionX = (left + cells[i].X) * gridSize,
                    PositionY = (top + cells[i].Y) * gridSize,
                    Rotation = 0,
                    // Unlinked character: each spawned token gets its own copy of the sheet.
                    // (the system may change each copy: a 5E creature's rolled Hit Points)
                    SheetData = sheet.TokensShareSheet ? null : (system?.NewTokenSheet(sheet.SheetData) ?? sheet.SheetData),
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                });
            }

            var loaded = await _tokens.CreateTokensAsync(newTokens);
            // Tokens with their own inventory start from a copy of their character's.
            foreach (var group in loaded.GroupBy(t => t.Character.Id))
                await _inventory.CopyTemplateToTokensAsync(versions[group.Key], group.Select(t => t.Id));

            var spawnedTokens = loaded.ToTokenDtos();
            await _views.ApplyToTokensAsync(spawnedTokens, campaignId);
            foreach (var tokenDto in spawnedTokens)
                await _realtime.BroadcastTokenCreated(dto.StageId.ToString(), tokenDto, clientId);

            return spawnedTokens;
        }
    }
}
