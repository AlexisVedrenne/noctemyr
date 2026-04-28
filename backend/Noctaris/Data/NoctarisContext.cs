using Microsoft.EntityFrameworkCore;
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
        public DbSet<JournalEntry> JournalEntries { get; set; }
        public DbSet<MapPin> MapPins { get; set; }
        public DbSet<MapPinTriggerLog> MapPinTriggerLogs { get; set; }
        public DbSet<CombatSession> CombatSessions { get; set; }
        public DbSet<CombatParticipant> CombatParticipants { get; set; }
        public DbSet<LoreArticle> LoreArticles { get; set; }
        public DbSet<TimelineEvent> TimelineEvents { get; set; }
        public DbSet<EncounterTemplate> EncounterTemplates { get; set; }
        public DbSet<EncounterTemplateEntry> EncounterTemplateEntries { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            // modelBuilder.ApplyConfigurationsFromAssembly(typeof(NoctarisContext).Assembly);
            modelBuilder.Entity<ChatMessage>()
                .HasOne(m => m.Author)
                .WithMany()
                .HasForeignKey(m => m.AuthorId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<Character>()
                .HasOne(c => c.Campaign)
                .WithMany(c => c.Characters)
                .OnDelete(DeleteBehavior.Cascade); // Si la campagne est supprimée → supprime les persos

            // Relation Personnage → Propriétaire (User)
            modelBuilder.Entity<Character>()
                .HasOne(c => c.Owner)
                .WithMany(u => u.Characters)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<CampaignUserRole>()
                .HasOne(r => r.Campaign)
                .WithMany(c => c.CampaignUserRoles)
                .HasForeignKey(r => r.CampaignId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CampaignUserRole>()
                .HasOne(r => r.User)
                .WithMany()
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<JournalEntry>()
                .HasOne(e => e.Author)
                .WithMany()
                .HasForeignKey(e => e.AuthorId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<JournalEntry>()
                .HasOne(e => e.Campaign)
                .WithMany()
                .HasForeignKey(e => e.CampaignId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<MapPin>()
                .HasOne(p => p.MapStage)
                .WithMany()
                .HasForeignKey(p => p.MapStageId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<MapPin>()
                .HasOne(p => p.Author)
                .WithMany()
                .HasForeignKey(p => p.AuthorId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<MapPin>()
                .HasOne(p => p.MediaFile)
                .WithMany()
                .HasForeignKey(p => p.MediaFileId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<MapPinTriggerLog>()
                .HasOne(l => l.MapPin)
                .WithMany()
                .HasForeignKey(l => l.MapPinId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<MapPinTriggerLog>()
                .HasOne(l => l.User)
                .WithMany()
                .HasForeignKey(l => l.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<MapPinTriggerLog>()
                .HasIndex(l => new { l.MapPinId, l.UserId })
                .IsUnique();

            modelBuilder.Entity<MediaFileLink>()
            .HasOne(l => l.File)
            .WithMany() // ton MediaFile n’a pas de ICollection<MediaFileLink>
            .HasForeignKey(l => l.FileId)
            .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CombatSession>()
                .HasOne(s => s.Campaign)
                .WithMany()
                .HasForeignKey(s => s.CampaignId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CombatSession>()
                .HasOne(s => s.MapStage)
                .WithMany()
                .HasForeignKey(s => s.MapStageId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<CombatParticipant>()
                .HasOne(p => p.CombatSession)
                .WithMany(s => s.Participants)
                .HasForeignKey(p => p.CombatSessionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CombatParticipant>()
                .HasOne(p => p.Character)
                .WithMany()
                .HasForeignKey(p => p.CharacterId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<CombatParticipant>()
                .HasOne(p => p.Token)
                .WithMany()
                .HasForeignKey(p => p.TokenId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<CombatParticipant>()
                .HasIndex(p => new { p.CombatSessionId, p.TokenId })
                .IsUnique()
                .HasFilter("\"TokenId\" IS NOT NULL");

            modelBuilder.Entity<LoreArticle>()
                .HasOne(a => a.World)
                .WithMany(w => w.LoreArticles)
                .HasForeignKey(a => a.WorldId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<TimelineEvent>()
                .HasOne(e => e.World)
                .WithMany(w => w.TimelineEvents)
                .HasForeignKey(e => e.WorldId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<LoreArticle>()
                .HasOne(a => a.Character)
                .WithMany()
                .HasForeignKey(a => a.CharacterId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<EncounterTemplate>()
                .HasOne(t => t.Campaign)
                .WithMany()
                .HasForeignKey(t => t.CampaignId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<EncounterTemplateEntry>()
                .HasOne(e => e.Template)
                .WithMany(t => t.Entries)
                .HasForeignKey(e => e.TemplateId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<EncounterTemplateEntry>()
                .HasOne(e => e.Character)
                .WithMany()
                .HasForeignKey(e => e.CharacterId)
                .OnDelete(DeleteBehavior.Cascade);

            var utcDate = DateTime.SpecifyKind(new DateTime(2025, 1, 1), DateTimeKind.Utc);

            modelBuilder.Entity<Role>().HasData(
                new Role
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
                    Name = "SuperAdmin",
                    Description = "Accès total : gestion des utilisateurs, invitations, tous les univers.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("22222222-2222-2222-2222-222222222222"),
                    Name = "Admin",
                    Description = "Peut créer et gérer ses propres univers, campagnes et personnages.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("33333333-3333-3333-3333-333333333333"),
                    Name = "Player",
                    Description = "Peut rejoindre des campagnes et consulter le lore public.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                }
            );

        }
    }
}
