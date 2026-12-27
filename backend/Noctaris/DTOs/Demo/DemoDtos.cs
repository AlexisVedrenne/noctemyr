using System.ComponentModel.DataAnnotations;
using Noctaris.DTOs.User;

namespace Noctaris.DTOs.Demo
{
    public class DemoStatusDto
    {
        public bool Enabled { get; set; }
        public int TableMinutes { get; set; }
        public int IdleMinutes { get; set; }
    }

    /// <summary>What the preparation of the tables needs to know: how many are left per language.</summary>
    public class DemoPoolDto
    {
        public Dictionary<string, int> Ready { get; set; } = [];
        public int Open { get; set; }
        public int Max { get; set; }
    }

    public class DemoSetupDto
    {
        [Required]
        public string Pseudo { get; set; } = string.Empty;
    }

    public class NewDemoTableDto
    {
        [Required]
        public string Language { get; set; } = string.Empty;
        public Guid CampaignId { get; set; }
        public Guid GameMasterId { get; set; }
        public Guid PlayerId { get; set; }
        [Required, MinLength(2), MaxLength(10)]
        public List<Guid> AccountIds { get; set; } = [];
    }

    public class StartDemoDto
    {
        [Required, StringLength(5)]
        public string Language { get; set; } = string.Empty;
    }

    public class DemoSessionDto
    {
        public string Token { get; set; } = string.Empty;
        public UserDto User { get; set; } = null!;
    }

    /// <summary>A visitor's table: both seats, so they can also see it as a player.</summary>
    public class DemoStartDto
    {
        public Guid CampaignId { get; set; }
        /// <summary>A duration, not a time: the visitor's clock may be wrong.</summary>
        public int SecondsLeft { get; set; }
        public DemoSessionDto GameMaster { get; set; } = null!;
        public DemoSessionDto Player { get; set; } = null!;
    }
}
