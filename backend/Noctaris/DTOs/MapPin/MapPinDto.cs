using Noctaris.Entities;

namespace Noctaris.DTOs.MapPin
{
    public class MapPinDto
    {
        public Guid Id { get; set; }
        public Guid MapStageId { get; set; }
        public float PosX { get; set; }
        public float PosY { get; set; }
        public MapPinType Type { get; set; }
        public string? Title { get; set; }
        public string? Content { get; set; }
        public Guid? MediaFileId { get; set; }
        public bool IsVisibleToPlayers { get; set; }
        public bool IsClickable { get; set; }
        public bool TriggerOnApproach { get; set; }
        public int? TriggerMaxCount { get; set; }
        public float TriggerRadius { get; set; }
        public string? Folder { get; set; }
        public bool IsPickupable { get; set; }
        public bool IsPickedUp { get; set; }
        public string? PickedUpByCharacterName { get; set; }
        public string? AuthorPseudo { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
