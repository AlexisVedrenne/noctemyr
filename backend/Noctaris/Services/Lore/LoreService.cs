using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.LoreRepo;
using Noctaris.Repositories.WorldRepo;

namespace Noctaris.Services.Lore
{
    public class LoreService : ILoreService
    {
        private readonly ILoreRepository _repo;
        private readonly IWorldRepository _worldRepo;
        private readonly ICharacterRepository _characterRepo;
        private readonly IMapper _mapper;

        public LoreService(ILoreRepository repo, IWorldRepository worldRepo, ICharacterRepository characterRepo, IMapper mapper)
        {
            _repo = repo;
            _worldRepo = worldRepo;
            _characterRepo = characterRepo;
            _mapper = mapper;
        }

        public async Task<ICollection<LoreArticleDto>> FetchByWorldAsync(Guid worldId, Guid userId, bool isOwner)
        {
            var articles = await _repo.FetchByWorldAsync(worldId, isOwner ? null : userId);
            return articles.Select(a => ToDto(a, userId, isOwner)).ToList();
        }

        public async Task<ICollection<LoreArticleDto>> FetchByCharacterAsync(Guid worldId, Guid characterId, Guid userId, bool isOwner)
        {
            var articles = await _repo.FetchByCharacterAsync(characterId, isOwner ? null : userId);
            // isOwner is about worldId: never return articles from another world.
            articles = articles.Where(a => a.WorldId == worldId).ToList();
            return articles.Select(a => ToDto(a, userId, isOwner)).ToList();
        }

        /// <summary>
        /// The world owner edits everything. Anyone else edits what they wrote; an article from before
        /// authors were recorded stays editable by the character's owner, as it was.
        /// </summary>
        private static bool CanEdit(LoreArticle a, Guid userId, bool isWorldOwner) =>
            isWorldOwner
            || a.AuthorId == userId
            || (a.AuthorId == null && a.CharacterId != null && a.Character?.Owner?.Id == userId);

        public async Task<LoreArticleDto> CreateAsync(CreateLoreArticleDto dto, Guid requestingUserId)
        {
            var isWorldOwner = await CheckWritePermissionAsync(dto.WorldId, dto.CharacterId, requestingUserId);

            if (string.IsNullOrWhiteSpace(dto.Title))
                throw new AppException("Le titre ne peut pas être vide.", 400);

            var article = new LoreArticle
            {
                Id = Guid.NewGuid(),
                WorldId = dto.WorldId,
                CharacterId = dto.CharacterId,
                Title = dto.Title.Trim(),
                Content = dto.Content ?? string.Empty,
                // Private = world owner only, or for a player a draft visible to them and the world owner.
                IsPublic = dto.IsPublic,
                AuthorId = requestingUserId,
                Tags = dto.Tags != null ? string.Join(",", dto.Tags) : string.Empty,
                Order = dto.Order,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(article);
            return ToDto(created, requestingUserId, isWorldOwner);
        }

        public async Task<LoreArticleDto> UpdateAsync(Guid worldId, UpdateLoreArticleDto dto, Guid requestingUserId)
        {
            var article = await _repo.FetchByIdAsync(dto.Id)
                ?? throw new AppException("Article introuvable.", 404);

            if (article.WorldId != worldId)
                throw new AppException("Article non lié à cet univers.", 400);

            var isWorldOwner = await CheckWritePermissionAsync(worldId, article.CharacterId, requestingUserId);
            if (!CanEdit(article, requestingUserId, isWorldOwner))
                throw new AppException("Accès refusé.", 403);

            if (string.IsNullOrWhiteSpace(dto.Title))
                throw new AppException("Le titre ne peut pas être vide.", 400);

            article.Title = dto.Title.Trim();
            article.Content = dto.Content ?? string.Empty;
            article.IsPublic = dto.IsPublic;
            article.Tags = dto.Tags != null ? string.Join(",", dto.Tags) : string.Empty;
            article.Order = dto.Order;

            var updated = await _repo.UpdateAsync(article);
            return ToDto(updated, requestingUserId, isWorldOwner);
        }

        public async Task DeleteAsync(Guid worldId, Guid articleId, Guid requestingUserId)
        {
            var article = await _repo.FetchByIdAsync(articleId)
                ?? throw new AppException("Article introuvable.", 404);

            if (article.WorldId != worldId)
                throw new AppException("Article non lié à cet univers.", 400);

            var isWorldOwner = await CheckWritePermissionAsync(worldId, article.CharacterId, requestingUserId);
            if (!CanEdit(article, requestingUserId, isWorldOwner))
                throw new AppException("Accès refusé.", 403);
            await _repo.DeleteAsync(article);
        }

        /// <summary>Throws 403 unless the user may write here; returns whether they own the world (only they write private lore).</summary>
        private async Task<bool> CheckWritePermissionAsync(Guid worldId, Guid? characterId, Guid userId)
        {
            var world = await _worldRepo.FetchWorldByIdAsync(worldId)
                ?? throw new AppException("Univers introuvable.", 404);

            bool isWorldOwner = world.Owner.Id == userId;

            if (characterId.HasValue)
            {
                var character = await _characterRepo.FetchCharacterByIdAsync(characterId.Value)
                    ?? throw new AppException("Personnage introuvable.", 404);

                if (isWorldOwner && character.Campaign?.WorldId == worldId) return true;   // MJ du monde → OK
                if (character.Owner?.Id == userId) return isWorldOwner;                   // propriétaire du perso → OK
                throw new AppException("Accès refusé.", 403);
            }

            if (!isWorldOwner)
                throw new AppException("Accès refusé.", 403);
            return true;
        }

        private static LoreArticleDto ToDto(LoreArticle a, Guid userId, bool isWorldOwner) => new()
        {
            AuthorId = a.AuthorId,
            CanEdit = CanEdit(a, userId, isWorldOwner),
            Id = a.Id,
            WorldId = a.WorldId,
            CharacterId = a.CharacterId,
            CharacterName = a.Character?.Name,
            CharacterMediaFileId = a.Character?.MediaFileId,
            Title = a.Title,
            Content = a.Content,
            IsPublic = a.IsPublic,
            Tags = string.IsNullOrEmpty(a.Tags) ? [] : a.Tags.Split(',', StringSplitOptions.RemoveEmptyEntries),
            Order = a.Order,
            CreatedAt = a.CreatedAt,
            UpdatedAt = a.UpdatedAt,
        };
    }
}
