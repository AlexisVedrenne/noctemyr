using Microsoft.EntityFrameworkCore;
using Noctaris.Entities;

namespace Noctaris.Data.Model
{
    /// <summary>Campaigns: members, invitations, chat, journal, music, game systems.</summary>
    internal static class CampaignsModel
    {
        public static void Configure(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<ChatMessage>()
                .HasOne(m => m.Author)
                .WithMany()
                .HasForeignKey(m => m.AuthorId)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<Campaign>()
                .Property(c => c.SettingsJson)
                .HasColumnType("jsonb");

            modelBuilder.Entity<Campaign>()
                .Property(c => c.AmbianceKey)
                .HasMaxLength(40);

            modelBuilder.Entity<Campaign>()
                .Property(c => c.GameSystemConfig)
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

            modelBuilder.Entity<GameSystemDefinition>()
                .HasIndex(g => g.Key)
                .IsUnique();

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
        }
    }
}
