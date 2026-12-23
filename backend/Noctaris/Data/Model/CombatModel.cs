using Microsoft.EntityFrameworkCore;
using Noctaris.Entities;

namespace Noctaris.Data.Model
{
    /// <summary>Fights, saved encounters and conditions.</summary>
    internal static class CombatModel
    {
        public static void Configure(ModelBuilder modelBuilder)
        {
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
        }
    }
}
