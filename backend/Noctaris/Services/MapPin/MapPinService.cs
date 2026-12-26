using Noctaris.Mappers;
using Noctaris.DTOs.MapPin;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.MapPinRepo;
using Noctaris.Repositories.MapRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.Access;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.MapPinService
{
    public class MapPinService : IMapPinService
    {
        private readonly IMapPinRepository _repo;
        private readonly IRealtimeNotifier _realtime;
        // Smallest reach of a click on a pin, in map pixels (same as the front, usePinInteraction).
        private const float ClickRadius = 22f;

        private readonly ICampaignAccessService _access;
        private readonly IMapRepository _maps;
        private readonly ITokenRepository _tokens;

        public MapPinService(IMapPinRepository repo, IRealtimeNotifier realtime, ICampaignAccessService access, IMapRepository maps, ITokenRepository tokens)
        {
            _maps = maps;
            _tokens = tokens;
            _repo = repo;
            _realtime = realtime;
            _access = access;
        }

        public async Task<ICollection<MapPinDto>> FetchAllByStage(Guid stageId, Guid userId)
        {
            var (_, isGm) = await _access.EnsureStageMemberAsync(stageId, userId);
            var pins = (await _repo.FetchAllByStageAsync(stageId)).ToMapPinDtos();
            return isGm ? pins : pins.Where(RealtimeNotifier.IsPinSentToPlayers).ToList();
        }

        public async Task<ICollection<MapPinDto>> FetchAllByCampaign(Guid campaignId, Guid userId)
        {
            await _access.EnsureGameMasterAsync(campaignId, userId);
            return (await _repo.FetchAllByCampaignAsync(campaignId)).ToMapPinDtos();
        }

        public async Task<MapPinDto> Create(CreateMapPinDto dto, Guid authorId, string? originClientId)
        {
            await _access.EnsureStageGameMasterAsync(dto.MapStageId, authorId);
            var pin = new MapPin
            {
                MapStageId = dto.MapStageId,
                PosX = dto.PosX,
                PosY = dto.PosY,
                Type = dto.Type,
                Title = dto.Title,
                Content = dto.Content,
                MediaFileId = dto.MediaFileId,
                IsVisibleToPlayers = dto.IsVisibleToPlayers,
                IsClickable = dto.IsClickable,
                TriggerOnApproach = dto.TriggerOnApproach,
                TriggerMaxCount = dto.TriggerMaxCount,
                TriggerRadius = dto.TriggerRadius,
                Folder = dto.Folder,
                IsPickupable = dto.IsPickupable,
                AuthorId = authorId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            var created = await _repo.CreateAsync(pin);
            var payload = created.ToMapPinDto();

            if (originClientId != null)
                await _realtime.BroadcastMapPinCreated(pin.MapStageId.ToString(), payload, originClientId);

            return payload;
        }

        public async Task<MapPinDto> Update(Guid id, UpdateMapPinDto dto, Guid userId, string? originClientId)
        {
            var pin = await _repo.FetchByIdAsync(id)
                ?? throw new AppException("Épingle introuvable.", 404);
            await _access.EnsureStageGameMasterAsync(pin.MapStageId, userId);

            pin.PosX = dto.PosX;
            pin.PosY = dto.PosY;
            pin.Type = dto.Type;
            pin.Title = dto.Title;
            pin.Content = dto.Content;
            pin.MediaFileId = dto.MediaFileId;
            pin.IsVisibleToPlayers = dto.IsVisibleToPlayers;
            pin.IsClickable = dto.IsClickable;
            pin.TriggerOnApproach = dto.TriggerOnApproach;
            pin.TriggerMaxCount = dto.TriggerMaxCount;
            pin.TriggerRadius = dto.TriggerRadius;
            pin.Folder = dto.Folder;
            pin.IsPickupable = dto.IsPickupable;
            pin.UpdatedAt = DateTime.UtcNow;

            await _repo.UpdateAsync(pin);
            var payload = pin.ToMapPinDto();

            if (originClientId != null)
                await _realtime.BroadcastMapPinUpdated(pin.MapStageId.ToString(), payload, originClientId);

            return payload;
        }

        public async Task Delete(Guid id, Guid userId, string? originClientId)
        {
            var pin = await _repo.FetchByIdAsync(id)
                ?? throw new AppException("Épingle introuvable.", 404);
            await _access.EnsureStageGameMasterAsync(pin.MapStageId, userId);

            var stageId = pin.MapStageId.ToString();
            await _repo.DeleteAsync(pin);

            if (originClientId != null)
                await _realtime.BroadcastMapPinDeleted(stageId, id.ToString(), originClientId);
        }

        public async Task SetVisibility(Guid id, bool isVisible, Guid userId, string? originClientId)
        {
            var pin = await _repo.FetchByIdAsync(id)
                ?? throw new AppException("Épingle introuvable.", 404);
            await _access.EnsureStageGameMasterAsync(pin.MapStageId, userId);

            pin.IsVisibleToPlayers = isVisible;
            pin.UpdatedAt = DateTime.UtcNow;
            await _repo.UpdateAsync(pin);

            if (originClientId != null)
                await _realtime.BroadcastMapPinVisibilityChanged(pin.MapStageId.ToString(), pin.ToMapPinDto(), originClientId);
        }

        public async Task<ICollection<MapPinDto>> Reveal(Guid stageId, RevealMapPinsDto dto, Guid userId)
        {
            var (_, isGm) = await _access.EnsureStageMemberAsync(stageId, userId);
            var found = new List<MapPin>();
            if (isGm) return found.ToMapPinDtos();

            // Where the token really is, not where the client says.
            Token? token = null;
            if (dto.TokenId is Guid tokenId)
            {
                await _access.EnsureCanControlTokenAsync(tokenId, userId);
                token = await _tokens.FetchTokenByIdAsync(tokenId);
                if (token?.StageId != stageId) throw new AppException("Ce jeton n'est pas sur ce niveau.", 400);
            }

            var hidden = (await _repo.FetchAllByStageAsync(stageId)).Where(p => !p.IsVisibleToPlayers && !p.IsPickedUp).ToList();
            if (hidden.Count == 0) return found.ToMapPinDtos();
            var grid = (await _maps.FetchMapStageAsync(stageId))!.Map.GridSize;

            foreach (var pin in hidden)
            {
                if (token != null && pin.TriggerOnApproach && Distance(pin, token.PositionX, token.PositionY) <= pin.TriggerRadius * grid)
                {
                    var count = (await _repo.GetTriggerLogAsync(pin.Id, userId))?.TriggerCount ?? 0;
                    if (pin.TriggerMaxCount is int max && count >= max) continue;
                    await LogTrigger(pin.Id, userId);
                    found.Add(pin);
                }
                else if (dto.X is float x && dto.Y is float y && pin.IsClickable
                    && Distance(pin, x, y) <= Math.Max(ClickRadius, pin.TriggerRadius * grid))
                {
                    found.Add(pin);
                }
            }
            return found.ToMapPinDtos();
        }

        private static float Distance(MapPin pin, float x, float y) => MathF.Sqrt((pin.PosX - x) * (pin.PosX - x) + (pin.PosY - y) * (pin.PosY - y));

        public async Task LogTrigger(Guid id, Guid userId)
        {
            var pin = await _repo.FetchByIdAsync(id)
                ?? throw new AppException("Épingle introuvable.", 404);
            await _access.EnsureStageMemberAsync(pin.MapStageId, userId);

            var log = new MapPinTriggerLog
            {
                MapPinId = id,
                UserId = userId,
                TriggerCount = 1,
                LastTriggeredAt = DateTime.UtcNow
            };

            await _repo.UpsertTriggerLogAsync(log);
        }
    }
}
