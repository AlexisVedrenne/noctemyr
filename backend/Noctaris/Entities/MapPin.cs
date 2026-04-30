namespace Noctaris.Entities
{
    public class MapPin
    {
        public Guid Id { get; set; }
        public Guid MapStageId { get; set; }
        public MapStage MapStage { get; set; } = null!;

        public float PosX { get; set; }
        public float PosY { get; set; }

        public MapPinType Type { get; set; } = MapPinType.Text;

        public string? Title { get; set; }
        public string? Content { get; set; }
        public Guid? MediaFileId { get; set; }
        public MediaFile? MediaFile { get; set; }

        public bool IsVisibleToPlayers { get; set; } = false;
        public bool IsClickable { get; set; } = true;
        public bool TriggerOnApproach { get; set; } = false;
        public int? TriggerMaxCount { get; set; }
        public float TriggerRadius { get; set; } = 2f;

        public string? Folder { get; set; }

        public bool IsPickupable { get; set; } = false;
        public bool IsPickedUp { get; set; } = false;
        public Guid? PickedUpByCharacterId { get; set; }
        public Character? PickedUpByCharacter { get; set; }

        public Guid AuthorId { get; set; }
        public User Author { get; set; } = null!;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
