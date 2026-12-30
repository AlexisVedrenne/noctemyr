using Microsoft.EntityFrameworkCore;
using Noctaris.Data.Model;
using Noctaris.Entities;

namespace Noctaris.Data
{
    public class NoctarisContext : DbContext
    {
        public NoctarisContext(DbContextOptions<NoctarisContext> options) : base(options) { }

        public DbSet<User> Users { get; set; }
        public DbSet<Role> Roles { get; set; }
        public DbSet<Campaign> Campaigns { get; set; }
        public DbSet<World> Worlds { get; set; }
        public DbSet<Map> Maps { get; set; }
        public DbSet<MapStage> MapStages { get; set; }
        public DbSet<CharacterType> CharacterTypes { get; set; }
        public DbSet<Character> Characters { get; set; }
        public DbSet<CharacterFolder> CharacterFolders { get; set; }
        public DbSet<CampaignCharacter> CampaignCharacters { get; set; }
        public DbSet<Token> Tokens { get; set; }
        public DbSet<ChatMessage> ChatMessages { get; set; }
        public DbSet<CampaignUserRole> CampaignRoles { get; set; }
        public DbSet<MediaFolder> MediaFolders { get; set;  }
        public DbSet<MediaFile> MediaFiles { get; set; }
        public DbSet<MediaLink> MediaLinks { get; set; }
        public DbSet<MediaFileLink> MediaFileLinks { get; set; }
        public DbSet<ExplorationHistory> ExplorationHistories { get; set; }
        public DbSet<PasswordResetToken> PasswordResetTokens { get; set; }
        public DbSet<Invitation> Invitations { get; set; }
        public DbSet<InstanceSettings> InstanceSettings { get; set; }
        public DbSet<JournalEntry> JournalEntries { get; set; }
        public DbSet<MapPin> MapPins { get; set; }
        public DbSet<MapPinTriggerLog> MapPinTriggerLogs { get; set; }
        public DbSet<CombatSession> CombatSessions { get; set; }
        public DbSet<CombatParticipant> CombatParticipants { get; set; }
        public DbSet<LoreArticle> LoreArticles { get; set; }
        public DbSet<TimelineEvent> TimelineEvents { get; set; }
        public DbSet<EncounterTemplate> EncounterTemplates { get; set; }
        public DbSet<EncounterTemplateEntry> EncounterTemplateEntries { get; set; }
        public DbSet<ConditionDefinition> ConditionDefinitions { get; set; }
        public DbSet<TokenCondition> TokenConditions { get; set; }
        public DbSet<StagePortal> StagePortals { get; set; }
        public DbSet<InventoryItem> InventoryItems { get; set; }
        public DbSet<Wall> Walls { get; set; }
        public DbSet<Roof> Roofs { get; set; }
        public DbSet<CharacterNote> CharacterNotes { get; set; }
        public DbSet<QuickAction> QuickActions { get; set; }
        public DbSet<LightSource> LightSources { get; set; }
        public DbSet<Playlist> Playlists { get; set; }
        public DbSet<PlaylistTrack> PlaylistTracks { get; set; }
        public DbSet<GameSystemDefinition> GameSystemDefinitions { get; set; }
        public DbSet<CampaignInvitation> CampaignInvitations { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            // One file per domain in Data/Model.
            AccountsModel.Configure(modelBuilder);
            CampaignsModel.Configure(modelBuilder);
            CharactersModel.Configure(modelBuilder);
            MapsModel.Configure(modelBuilder);
            CombatModel.Configure(modelBuilder);
            WorldsModel.Configure(modelBuilder);
            SeedData.Configure(modelBuilder);
        }
    }
}
