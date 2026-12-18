using System.Diagnostics.CodeAnalysis;
using Noctaris.DTOs.Combat;
using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Encounter;
using Noctaris.DTOs.Inventory;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.MapPin;
using Noctaris.DTOs.Media;
using Noctaris.DTOs.Playlist;
using Noctaris.DTOs.User;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Riok.Mapperly.Abstractions;

namespace Noctaris.Mappers
{
    /// <summary>
    /// Entity → DTO mappings, generated at compile time by Mapperly (replaces AutoMapper,
    /// whose v15+ license is not compatible with the project's AGPL license).
    ///
    /// Rules kept from AutoMapper:
    /// - every method accepts null and returns null (navigations EF did not load are null at
    ///   runtime even when declared non-nullable);
    /// - a null source collection gives an empty list;
    /// - an object reached twice in the same graph maps to the same DTO (reference handling),
    ///   so cycles loaded by EF (campaign ↔ world, file ↔ uploader) never recurse forever.
    /// A new DTO property with the same name as the entity property is mapped automatically.
    /// </summary>
    [Mapper(
        UseReferenceHandling = true,
        PropertyNameMappingStrategy = PropertyNameMappingStrategy.CaseInsensitive,
        ThrowOnMappingNullMismatch = false,
        ThrowOnPropertyMappingNullMismatch = false,
        RequiredMappingStrategy = RequiredMappingStrategy.None)]
    public static partial class DtoMapper
    {
        // ---- Combat ----

        [MapPropertyFromSource(nameof(CombatSessionDto.Participants), Use = nameof(OrderedParticipants))]
        [return: NotNullIfNotNull(nameof(source))]
        public static partial CombatSessionDto? ToCombatSessionDto(this CombatSession? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial CombatParticipantDto? ToCombatParticipantDto(this CombatParticipant? source);

        private static List<CombatParticipantDto> OrderedParticipants(CombatSession source)
            => (source.Participants ?? Enumerable.Empty<CombatParticipant>())
                .OrderBy(p => p.Order)
                .Select(p => p.ToCombatParticipantDto())
                .ToList();

        // ---- Encounters ----

        [return: NotNullIfNotNull(nameof(source))]
        public static partial EncounterTemplateDto? ToEncounterTemplateDto(this EncounterTemplate? source);

        [MapPropertyFromSource(nameof(EncounterTemplateEntryDto.CharacterName), Use = nameof(EntryCharacterName))]
        [return: NotNullIfNotNull(nameof(source))]
        public static partial EncounterTemplateEntryDto? ToEncounterTemplateEntryDto(this EncounterTemplateEntry? source);

        private static string? EntryCharacterName(EncounterTemplateEntry source) => source.Character?.Name;

        // ---- Inventory ----

        [return: NotNullIfNotNull(nameof(source))]
        public static partial InventoryItemDto? ToInventoryItemDto(this InventoryItem? source);

        // ---- Map pins ----

        [MapPropertyFromSource(nameof(MapPinDto.AuthorPseudo), Use = nameof(PinAuthorPseudo))]
        [MapPropertyFromSource(nameof(MapPinDto.PickedUpByCharacterName), Use = nameof(PinPickedUpByName))]
        [return: NotNullIfNotNull(nameof(source))]
        public static partial MapPinDto? ToMapPinDto(this MapPin? source);

        private static string? PinAuthorPseudo(MapPin source) => source.Author?.Pseudo;
        private static string? PinPickedUpByName(MapPin source) => source.PickedUpByCharacter?.Name;

        // ---- Maps, levels, tokens ----

        [return: NotNullIfNotNull(nameof(source))]
        public static partial MapDto? ToMapDto(this Map? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial MapStageDto? ToMapStageDto(this MapStage? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial MapStageTokenDto? ToMapStageTokenDto(this MapStage? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial TokenDto? ToTokenDto(this Token? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial StagePortalDto? ToStagePortalDto(this StagePortal? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial WallDto? ToWallDto(this Wall? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial RoofPointDto? ToRoofPointDto(this RoofPoint? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial RoofDto? ToRoofDto(this Roof? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial LightSourceDto? ToLightSourceDto(this LightSource? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial ConditionDefinitionDto? ToConditionDefinitionDto(this ConditionDefinition? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial TokenConditionDto? ToTokenConditionDto(this TokenCondition? source);

        // ---- Media ----

        [return: NotNullIfNotNull(nameof(source))]
        public static partial MediaFolderDto? ToMediaFolderDto(this MediaFolder? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial MediaFileDto? ToMediaFileDto(this MediaFile? source);

        // ---- Playlists ----

        [return: NotNullIfNotNull(nameof(source))]
        public static partial PlaylistDto? ToPlaylistDto(this Playlist? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial PlaylistTrackDto? ToPlaylistTrackDto(this PlaylistTrack? source);

        // ---- Users ----

        [return: NotNullIfNotNull(nameof(source))]
        public static partial UserDto? ToUserDto(this User? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial OwnerDto? ToOwnerDto(this User? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial RoleDto? ToRoleDto(this Role? source);

        // ---- Worlds, campaigns, characters ----

        [return: NotNullIfNotNull(nameof(source))]
        public static partial WorldDto? ToWorldDto(this World? source);

        [MapProperty(nameof(Campaign.CampaignUserRoles), nameof(CampaignDto.Players))]
        [return: NotNullIfNotNull(nameof(source))]
        public static partial CampaignDto? ToCampaignDto(this Campaign? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static CampaignPlayerDto? ToCampaignPlayerDto(this CampaignUserRole? source)
        {
            if (source == null) return null;
            return new CampaignPlayerDto
            {
                Id = source.User?.Id ?? default,
                Pseudo = source.User?.Pseudo,
                FirstName = source.User?.FirstName,
                LastName = source.User?.LastName,
                Picture = source.User?.Picture.ToMediaFileDto(),
                CampaignRole = source.Name.ToString(),
                Color = source.Color,
                Pronouns = source.Pronouns,
            };
        }

        [return: NotNullIfNotNull(nameof(source))]
        public static partial CharacterDto? ToCharacterDto(this Character? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial CharacterTokenDto? ToCharacterTokenDto(this Character? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial CharacterTypeDto? ToCharacterTypeDto(this CharacterType? source);

        [return: NotNullIfNotNull(nameof(source))]
        public static partial CharacterFolderDto? ToCharacterFolderDto(this CharacterFolder? source);

        [MapProperty(nameof(ChatMessage.UserId), nameof(ChatMessageDto.SenderUserId))]
        [return: NotNullIfNotNull(nameof(source))]
        public static partial ChatMessageDto? ToChatMessageDto(this ChatMessage? source);

        [MapPropertyFromSource(nameof(JournalEntryDto.Author), Use = nameof(JournalAuthor))]
        [return: NotNullIfNotNull(nameof(source))]
        public static partial JournalEntryDto? ToJournalEntryDto(this JournalEntry? source);

        // An entry just created is not reloaded: its author is not loaded, only AuthorId is set.
        // The client still gets the author's id (AutoMapper's unflattening did the same).
        private static OwnerDto? JournalAuthor(JournalEntry source)
            => source.Author != null ? source.Author.ToOwnerDto()
             : source.AuthorId is Guid id ? new OwnerDto { Id = id }
             : null;

        // ---- Lists (null source = empty list, like AutoMapper) ----

        public static List<CampaignDto> ToCampaignDtos(this IEnumerable<Campaign>? source) => ListOf(source, ToCampaignDto);
        public static List<CharacterDto> ToCharacterDtos(this IEnumerable<Character>? source) => ListOf(source, ToCharacterDto);
        public static List<CharacterFolderDto> ToCharacterFolderDtos(this IEnumerable<CharacterFolder>? source) => ListOf(source, ToCharacterFolderDto);
        public static List<CharacterTypeDto> ToCharacterTypeDtos(this IEnumerable<CharacterType>? source) => ListOf(source, ToCharacterTypeDto);
        public static List<ChatMessageDto> ToChatMessageDtos(this IEnumerable<ChatMessage>? source) => ListOf(source, ToChatMessageDto);
        public static List<ConditionDefinitionDto> ToConditionDefinitionDtos(this IEnumerable<ConditionDefinition>? source) => ListOf(source, ToConditionDefinitionDto);
        public static List<EncounterTemplateDto> ToEncounterTemplateDtos(this IEnumerable<EncounterTemplate>? source) => ListOf(source, ToEncounterTemplateDto);
        public static List<InventoryItemDto> ToInventoryItemDtos(this IEnumerable<InventoryItem>? source) => ListOf(source, ToInventoryItemDto);
        public static List<JournalEntryDto> ToJournalEntryDtos(this IEnumerable<JournalEntry>? source) => ListOf(source, ToJournalEntryDto);
        public static List<LightSourceDto> ToLightSourceDtos(this IEnumerable<LightSource>? source) => ListOf(source, ToLightSourceDto);
        public static List<MapDto> ToMapDtos(this IEnumerable<Map>? source) => ListOf(source, ToMapDto);
        public static List<MapPinDto> ToMapPinDtos(this IEnumerable<MapPin>? source) => ListOf(source, ToMapPinDto);
        public static List<MediaFileDto> ToMediaFileDtos(this IEnumerable<MediaFile>? source) => ListOf(source, ToMediaFileDto);
        public static List<MediaFolderDto> ToMediaFolderDtos(this IEnumerable<MediaFolder>? source) => ListOf(source, ToMediaFolderDto);
        public static List<OwnerDto> ToOwnerDtos(this IEnumerable<User>? source) => ListOf(source, ToOwnerDto);
        public static List<PlaylistDto> ToPlaylistDtos(this IEnumerable<Playlist>? source) => ListOf(source, ToPlaylistDto);
        public static List<RoofDto> ToRoofDtos(this IEnumerable<Roof>? source) => ListOf(source, ToRoofDto);
        public static List<TokenDto> ToTokenDtos(this IEnumerable<Token>? source) => ListOf(source, ToTokenDto);
        public static List<WallDto> ToWallDtos(this IEnumerable<Wall>? source) => ListOf(source, ToWallDto);
        public static List<WorldDto> ToWorldDtos(this IEnumerable<World>? source) => ListOf(source, ToWorldDto);

        private static List<TDto> ListOf<TEntity, TDto>(IEnumerable<TEntity>? source, Func<TEntity, TDto?> map)
            where TEntity : class
            where TDto : class
            => source == null ? new List<TDto>() : source.Select(e => map(e)!).ToList();
    }
}
