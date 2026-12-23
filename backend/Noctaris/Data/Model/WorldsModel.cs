using Microsoft.EntityFrameworkCore;
using Noctaris.Entities;

namespace Noctaris.Data.Model
{
    /// <summary>Worlds (lore, timeline) and accounts.</summary>
    internal static class WorldsModel
    {
        public static void Configure(ModelBuilder modelBuilder)
        {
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
        }
    }
}
