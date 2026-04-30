using Noctaris.Entities;

namespace Noctaris.DTOs.MapPin
{
    public class CreateMapPinDto
    {
        public Guid MapStageId { get; set; }
        public float PosX { get; set; }
        public float PosY { get; set; }
        public MapPinType Type { get; set; } = MapPinType.Text;
        public string? Title { get; set; }
        public string? Content { get; set; }
        public Guid? MediaFileId { get; set; }
        public bool IsVisibleToPlayers { get; set; } = false;
        public bool IsClickable { get; set; } = true;
        public bool TriggerOnApproach { get; set; } = false;
        public int? TriggerMaxCount { get; set; }
        public float TriggerRadius { get; set; } = 2f;
        public string? Folder { get; set; }
        public bool IsPickupable { get; set; } = false;
    }
}
