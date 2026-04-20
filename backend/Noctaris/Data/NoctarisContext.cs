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

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            // modelBuilder.ApplyConfigurationsFromAssembly(typeof(NoctarisContext).Assembly);
            modelBuilder.Entity<Character>()
                .HasOne(c => c.Campaign)
                .WithMany(c => c.Characters)
                .OnDelete(DeleteBehavior.Cascade); // Si la campagne est supprimée → supprime les persos

            // Relation Personnage → Propriétaire (User)
            modelBuilder.Entity<Character>()
                .HasOne(c => c.Owner)
                .WithMany(u => u.Characters)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<MediaFileLink>()
            .HasOne(l => l.File)
            .WithMany() // ton MediaFile n’a pas de ICollection<MediaFileLink>
            .HasForeignKey(l => l.FileId)
            .OnDelete(DeleteBehavior.Cascade);

            var utcDate = DateTime.SpecifyKind(new DateTime(2025, 1, 1), DateTimeKind.Utc);

            modelBuilder.Entity<Role>().HasData(
                new Role
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
                    Name = "Administrateur",
                    Description = "Gère l’ensemble du système, des utilisateurs et des univers.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("22222222-2222-2222-2222-222222222222"),
                    Name = "Modérateur",
                    Description = "Modère le contenu, gère les signalements et valide les publications.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("33333333-3333-3333-3333-333333333333"),
                    Name = "Architecte",
                    Description = "Conçoit la structure des univers (systèmes, races, mécaniques).",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("44444444-4444-4444-4444-444444444444"),
                    Name = "WorldBuilder",
                    Description = "Crée et gère des mondes, lieux, factions et éléments de lore.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("55555555-5555-5555-5555-555555555555"),
                    Name = "Scripteur",
                    Description = "Écrit les scripts narratifs, dialogues, quêtes et événements.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("66666666-6666-6666-6666-666666666666"),
                    Name = "Narrateur",
                    Description = "Dirige les campagnes, supervise les sessions et les participants.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("77777777-7777-7777-7777-777777777777"),
                    Name = "Illustrateur",
                    Description = "Ajoute et gère les visuels, cartes et personnages des univers.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("88888888-8888-8888-8888-888888888888"),
                    Name = "Conservateur",
                    Description = "Archive, restaure et versionne les univers et campagnes terminées.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("99999999-9999-9999-9999-999999999999"),
                    Name = "Testeur",
                    Description = "Accède aux univers en préproduction pour test et validation.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                    Name = "Utilisateur",
                    Description = "Participe aux univers, joue et interagit avec le contenu disponible.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"),
                    Name = "Visiteur",
                    Description = "Accès en lecture seule aux univers publics et aux campagnes ouvertes.",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                }
            );

        }
    }
}
