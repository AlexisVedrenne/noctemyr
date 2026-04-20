using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Noctaris.Entities
{
    public class ExplorationHistory
    {
        public Guid Id { get; set; }
        public Guid CharacterId { get; set; }
        public Character? Character { get; set; }
        public Guid MapStageId { get; set; }
        public MapStage? MapStage { get; set; }

        [Column(TypeName = "jsonb")]
        public string ExploredCirclesJson { get; set; } = "[]";
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    }
}
