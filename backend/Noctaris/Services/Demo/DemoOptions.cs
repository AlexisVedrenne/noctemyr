namespace Noctaris.Services.Demo
{
    /// <summary>
    /// Demo instance (Demo:Enabled, off by default): a visitor gets a table of their own without an account, and it is
    /// deleted after a while. Never turned on where people keep real campaigns: uploads and invitations are refused there.
    /// </summary>
    public sealed class DemoOptions
    {
        /// <summary>Only accounts at this address are ever deleted by the demo (".invalid" can never receive mail).</summary>
        public const string EmailDomain = "@demo.invalid";

        public bool Enabled { get; }
        /// <summary>How long a visitor keeps their table.</summary>
        public TimeSpan TableLifetime { get; }
        /// <summary>A table nobody shows any more is given back after this, long before its time is up.</summary>
        public TimeSpan IdleAfter { get; }
        /// <summary>Tables in use at the same time; beyond, the demo says it is full.</summary>
        public int MaxTables { get; }
        /// <summary>Tables one address may open per hour.</summary>
        public int StartsPerHour { get; }

        public DemoOptions(IConfiguration config)
        {
            Enabled = config.GetValue("Demo:Enabled", false);
            TableLifetime = TimeSpan.FromMinutes(Math.Clamp(config.GetValue("Demo:TableMinutes", 180), 1, 24 * 60));
            IdleAfter = TimeSpan.FromMinutes(Math.Max(1, config.GetValue("Demo:IdleMinutes", 30)));
            MaxTables = Math.Max(1, config.GetValue("Demo:MaxTables", 40));
            StartsPerHour = Math.Max(1, config.GetValue("Demo:StartsPerHour", 3));
        }

        public static bool IsDemoEmail(string? email) =>
            email != null && email.EndsWith(EmailDomain, StringComparison.OrdinalIgnoreCase);
    }
}
