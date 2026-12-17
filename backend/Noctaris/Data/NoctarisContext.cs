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
        public DbSet<LightSource> LightSources { get; set; }
        public DbSet<Playlist> Playlists { get; set; }
        public DbSet<PlaylistTrack> PlaylistTracks { get; set; }
        public DbSet<GameSystemDefinition> GameSystemDefinitions { get; set; }
        public DbSet<CampaignInvitation> CampaignInvitations { get; set; }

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

            modelBuilder.Entity<ExplorationHistory>()
                .HasIndex(e => new { e.CharacterId, e.MapStageId })
                .IsUnique();

            modelBuilder.Entity<Campaign>()
                .Property(c => c.SettingsJson)
                .HasColumnType("jsonb");

            modelBuilder.Entity<Campaign>()
                .Property(c => c.AmbianceKey)
                .HasMaxLength(40);

            modelBuilder.Entity<Character>()
                .Property(c => c.SheetData)
                .HasColumnType("jsonb");

            modelBuilder.Entity<Character>()
                .Property(c => c.TokensShareSheet)
                // Default true for existing rows. Sentinel true: EF only omits the column when
                // the value is true, so an explicit false is still written.
                .HasDefaultValue(true)
                .HasSentinel(true);

            modelBuilder.Entity<Character>()
                .Property(c => c.TokensShareInventory)
                // Same as TokensShareSheet: true for existing rows, an explicit false is written.
                .HasDefaultValue(true)
                .HasSentinel(true);

            modelBuilder.Entity<Token>()
                .Property(t => t.SheetData)
                .HasColumnType("jsonb");

            // Relation Personnage → Propriétaire (User)
            modelBuilder.Entity<Character>()
                .HasOne(c => c.Owner)
                .WithMany(u => u.Characters)
                .OnDelete(DeleteBehavior.SetNull);

            // Dossiers de personnages
            modelBuilder.Entity<CharacterFolder>()
                .HasOne(f => f.Campaign)
                .WithMany()
                .HasForeignKey(f => f.CampaignId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CharacterFolder>()
                .HasOne(f => f.ParentFolder)
                .WithMany(f => f.SubFolders)
                .HasForeignKey(f => f.ParentFolderId)
                .OnDelete(DeleteBehavior.Cascade); // Supprimer un dossier supprime ses sous-dossiers

            modelBuilder.Entity<Character>()
                .HasOne(c => c.Folder)
                .WithMany(f => f.Characters)
                .HasForeignKey(c => c.FolderId)
                .OnDelete(DeleteBehavior.SetNull); // Supprimer un dossier → persos hors dossier

            // Types de personnage propres à chaque compte : un compte supprimé emporte ses types
            // (les personnages qui les utilisent sont ceux de ses univers, supprimés avec eux).
            modelBuilder.Entity<CharacterType>()
                .HasOne(t => t.Owner)
                .WithMany()
                .HasForeignKey(t => t.OwnerId)
                .OnDelete(DeleteBehavior.Cascade);

            // Personnage partagé : participation à une campagne autre que son origine
            modelBuilder.Entity<CampaignCharacter>()
                .HasOne(cc => cc.Campaign)
                .WithMany()
                .HasForeignKey(cc => cc.CampaignId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CampaignCharacter>()
                .HasOne(cc => cc.Character)
                .WithMany(c => c.CampaignLinks)
                .HasForeignKey(cc => cc.CharacterId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CampaignCharacter>()
                .HasOne(cc => cc.Folder)
                .WithMany()
                .HasForeignKey(cc => cc.FolderId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<CampaignCharacter>()
                .HasIndex(cc => new { cc.CampaignId, cc.CharacterId })
                .IsUnique();

            modelBuilder.Entity<CampaignCharacter>()
                .Property(cc => cc.SheetData)
                .HasColumnType("jsonb");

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

            modelBuilder.Entity<MapPin>()
                .HasOne(p => p.PickedUpByCharacter)
                .WithMany()
                .HasForeignKey(p => p.PickedUpByCharacterId)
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

            // Who wrote the article: a player's private article is a draft visible to them and the world owner.
            modelBuilder.Entity<LoreArticle>()
                .HasOne(a => a.Author)
                .WithMany()
                .HasForeignKey(a => a.AuthorId)
                .OnDelete(DeleteBehavior.SetNull);

            // One account per email address (emails are stored trimmed and lowercase). Accounts without an
            // email (old bootstrap) keep "" and are not concerned.
            modelBuilder.Entity<User>()
                .HasIndex(u => u.Email)
                .IsUnique()
                .HasFilter("\"Email\" <> ''");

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

            modelBuilder.Entity<Playlist>()
                .HasOne(p => p.Campaign)
                .WithMany()
                .HasForeignKey(p => p.CampaignId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<PlaylistTrack>()
                .HasOne(t => t.Playlist)
                .WithMany(p => p.Tracks)
                .HasForeignKey(t => t.PlaylistId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<TokenCondition>()
                .HasOne(tc => tc.Token)
                .WithMany(t => t.Conditions)
                .HasForeignKey(tc => tc.TokenId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<TokenCondition>()
                .HasOne(tc => tc.ConditionDefinition)
                .WithMany(d => d.TokenConditions)
                .HasForeignKey(tc => tc.ConditionDefinitionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<ConditionDefinition>()
                .HasIndex(d => d.Key)
                .IsUnique();

            modelBuilder.Entity<StagePortal>()
                .HasOne(p => p.SourceStage)
                .WithMany(s => s.Portals)
                .HasForeignKey(p => p.SourceStageId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<StagePortal>()
                .HasOne(p => p.TargetStage)
                .WithMany()
                .HasForeignKey(p => p.TargetStageId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<StagePortal>()
                .HasOne(p => p.ReturnPortal)
                .WithMany()
                .HasForeignKey(p => p.ReturnPortalId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<InventoryItem>()
                .HasOne(i => i.Character)
                .WithMany(c => c.InventoryItems)
                .HasForeignKey(i => i.CharacterId)
                .OnDelete(DeleteBehavior.Cascade);

            // A campaign's own copy of a shared character's inventory goes with its link.
            modelBuilder.Entity<InventoryItem>()
                .HasOne(i => i.CampaignCharacter)
                .WithMany(cc => cc.InventoryItems)
                .HasForeignKey(i => i.CampaignCharacterId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Cascade);

            // A token's own items go with it.
            modelBuilder.Entity<InventoryItem>()
                .HasOne(i => i.Token)
                .WithMany()
                .HasForeignKey(i => i.TokenId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<InventoryItem>()
                .HasOne(i => i.ImageMediaFile)
                .WithMany()
                .HasForeignKey(i => i.ImageMediaFileId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<InventoryItem>()
                .HasOne(i => i.SourcePin)
                .WithMany()
                .HasForeignKey(i => i.SourcePinId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<Wall>()
                .HasOne(w => w.MapStage)
                .WithMany(s => s.Walls)
                .HasForeignKey(w => w.MapStageId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CharacterNote>(note =>
            {
                note.HasOne(n => n.Character).WithMany().HasForeignKey(n => n.CharacterId).OnDelete(DeleteBehavior.Cascade);
                note.HasOne(n => n.Campaign).WithMany().HasForeignKey(n => n.CampaignId).OnDelete(DeleteBehavior.Cascade);
                note.HasOne(n => n.Author).WithMany().HasForeignKey(n => n.AuthorId).OnDelete(DeleteBehavior.Cascade);
                note.Property(n => n.Title).HasMaxLength(200);
                note.HasIndex(n => new { n.CharacterId, n.CampaignId });
            });

            modelBuilder.Entity<Roof>(roof =>
            {
                roof.HasOne(r => r.MapStage)
                    .WithMany(s => s.Roofs)
                    .HasForeignKey(r => r.MapStageId)
                    .OnDelete(DeleteBehavior.Cascade);
                // The polygon's corners: one JSON column.
                roof.OwnsMany(r => r.Points, p => p.ToJson());
            });

            modelBuilder.Entity<LightSource>()
                .HasOne(l => l.MapStage)
                .WithMany(s => s.LightSources)
                .HasForeignKey(l => l.MapStageId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<GameSystemDefinition>()
                .HasIndex(g => g.Key)
                .IsUnique();

            modelBuilder.Entity<GameSystemDefinition>()
                .Property(g => g.ConfigJson)
                .HasColumnType("jsonb");

            modelBuilder.Entity<CampaignInvitation>()
                .HasOne(i => i.Campaign)
                .WithMany()
                .HasForeignKey(i => i.CampaignId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CampaignInvitation>()
                .HasOne(i => i.CreatedBy)
                .WithMany()
                .HasForeignKey(i => i.CreatedById)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<CampaignInvitation>()
                .HasIndex(i => i.Token)
                .IsUnique();

            var utcDate = DateTime.SpecifyKind(new DateTime(2025, 1, 1), DateTimeKind.Utc);

            modelBuilder.Entity<GameSystemDefinition>().HasData(
                new GameSystemDefinition
                {
                    Id = Guid.Parse("a0000001-0000-0000-0000-000000000001"),
                    Key = "simple-jdr",
                    Label = "Simple JDR",
                    Description = "Système généraliste minimaliste. 4 stats (Force, Agilité, Esprit, Social), pool de 12 points, PV, Mana, Défense.",
                    RulesContent = null,
                    IconUrl = null,
                    ConfigJson = null,
                    IsVisible = true,
                    IsDeprecated = false,
                    SortOrder = 0,
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                },
                new GameSystemDefinition
                {
                    Id = Guid.Parse("a0000001-0000-0000-0000-000000000002"),
                    Key = "vestigia",
                    Label = "Vestigia",
                    Description = "Système narratif libre. 6 attributs (Force, Agilité, Intelligence, Instinct, Présence, Vitalité), pool d10, affinité tag.",
                    RulesContent = null,
                    IconUrl = null,
                    ConfigJson = null,
                    IsVisible = true,
                    IsDeprecated = false,
                    SortOrder = 1,
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                },
                new GameSystemDefinition
                {
                    Id = Guid.Parse("a0000001-0000-0000-0000-000000000003"),
                    Key = "les-cendres",
                    Label = "Les Cendres",
                    Description = "Post-apocalypse survie. 5 stats (modificateurs −1 à +3), résolution 2d6+mod. Ressources, Fatigue, Radiation et mutations permanentes.",
                    RulesContent = null,
                    IconUrl = null,
                    ConfigJson = null,
                    IsVisible = true,
                    IsDeprecated = false,
                    SortOrder = 2,
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                }
            );

            modelBuilder.Entity<ConditionDefinition>().HasData(
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000001"), Key = "poisoned",    Label = "Empoisonné",   IconMdi = "mdi-skull-crossbones", Color = "#4caf50", AnimationType = "pulse",  AnimationSpeed = "slow",   ShowAura = true,  AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000002"), Key = "burning",     Label = "En feu",       IconMdi = "mdi-fire",             Color = "#ff5722", AnimationType = "pulse",  AnimationSpeed = "fast",   ShowAura = true,  AuraSize = "medium", CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000003"), Key = "frozen",      Label = "Gelé",         IconMdi = "mdi-snowflake",        Color = "#64b5f6", AnimationType = "glow",   AnimationSpeed = "slow",   ShowAura = true,  AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000004"), Key = "stunned",     Label = "Étourdi",      IconMdi = "mdi-star-circle",      Color = "#ffeb3b", AnimationType = "rotate", AnimationSpeed = "slow",   ShowAura = false, AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000005"), Key = "blinded",     Label = "Aveuglé",      IconMdi = "mdi-eye-off",          Color = "#9e9e9e", AnimationType = "none",   AnimationSpeed = "normal", ShowAura = false, AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000006"), Key = "invisible",   Label = "Invisible",    IconMdi = "mdi-eye-off-outline",  Color = "#b0bec5", AnimationType = "none",   AnimationSpeed = "normal", ShowAura = false, AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000007"), Key = "blessed",     Label = "Béni",         IconMdi = "mdi-star-four-points", Color = "#ffd54f", AnimationType = "glow",   AnimationSpeed = "slow",   ShowAura = true,  AuraSize = "medium", CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000008"), Key = "cursed",      Label = "Maudit",       IconMdi = "mdi-skull",            Color = "#7b1fa2", AnimationType = "pulse",  AnimationSpeed = "slow",   ShowAura = true,  AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000009"), Key = "frightened",  Label = "Effrayé",      IconMdi = "mdi-ghost",            Color = "#ef9a9a", AnimationType = "shake",  AnimationSpeed = "fast",   ShowAura = false, AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000010"), Key = "prone",       Label = "À terre",      IconMdi = "mdi-account-arrow-down", Color = "#a1887f", AnimationType = "none", AnimationSpeed = "normal", ShowAura = false, AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000011"), Key = "restrained",  Label = "Entravé",      IconMdi = "mdi-link-variant",     Color = "#ff8f00", AnimationType = "none",   AnimationSpeed = "normal", ShowAura = false, AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate },
                new ConditionDefinition { Id = Guid.Parse("c0000001-0000-0000-0000-000000000012"), Key = "concentrating", Label = "Concentration", IconMdi = "mdi-brain",          Color = "#80deea", AnimationType = "glow",   AnimationSpeed = "slow",   ShowAura = true,  AuraSize = "small",  CreatedAt = utcDate, UpdatedAt = utcDate }
            );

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
