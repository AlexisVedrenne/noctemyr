using Microsoft.EntityFrameworkCore;
using Noctaris.Entities;

namespace Noctaris.Data.Model
{
    /// <summary>Maps: tokens, pins, portals, walls, roofs, lights, files.</summary>
    internal static class MapsModel
    {
        public static void Configure(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Token>()
                .Property(t => t.SheetData)
                .HasColumnType("jsonb");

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

            modelBuilder.Entity<Wall>()
                .HasOne(w => w.MapStage)
                .WithMany(s => s.Walls)
                .HasForeignKey(w => w.MapStageId)
                .OnDelete(DeleteBehavior.Cascade);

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
        }
    }
}
