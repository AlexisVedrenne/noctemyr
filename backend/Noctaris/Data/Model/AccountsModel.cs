using Microsoft.EntityFrameworkCore;
using Noctaris.Entities;

namespace Noctaris.Data.Model
{
    /// <summary>Accounts, invitations and instance settings.</summary>
    internal static class AccountsModel
    {
        public static void Configure(ModelBuilder modelBuilder)
        {
            // An invitation goes with the admin who made it. Never "set null": null means "asked by the visitor".
            modelBuilder.Entity<Invitation>()
                .HasOne(i => i.CreatedBy)
                .WithMany()
                .HasForeignKey(i => i.CreatedById)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<InstanceSettings>()
                .Property(s => s.Id)
                .ValueGeneratedNever();
        }
    }
}
