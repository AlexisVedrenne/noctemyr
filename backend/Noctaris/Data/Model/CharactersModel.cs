using Microsoft.EntityFrameworkCore;
using Noctaris.Entities;

namespace Noctaris.Data.Model
{
    /// <summary>Characters: folders, types, campaigns they take part in, notes, shortcuts, inventory, explored fog.</summary>
    internal static class CharactersModel
    {
        public static void Configure(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Character>()
                .HasOne(c => c.Campaign)
                .WithMany(c => c.Characters)
                .OnDelete(DeleteBehavior.Cascade); // Si la campagne est supprimée → supprime les persos

            modelBuilder.Entity<ExplorationHistory>()
                .HasIndex(e => new { e.CharacterId, e.MapStageId })
                .IsUnique();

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

            modelBuilder.Entity<CharacterNote>(note =>
            {
                note.HasOne(n => n.Character).WithMany().HasForeignKey(n => n.CharacterId).OnDelete(DeleteBehavior.Cascade);
                note.HasOne(n => n.Campaign).WithMany().HasForeignKey(n => n.CampaignId).OnDelete(DeleteBehavior.Cascade);
                note.HasOne(n => n.Author).WithMany().HasForeignKey(n => n.AuthorId).OnDelete(DeleteBehavior.Cascade);
                note.Property(n => n.Title).HasMaxLength(200);
                note.HasIndex(n => new { n.CharacterId, n.CampaignId });
            });

            // Shortcuts go with their user, their character or their campaign.
            modelBuilder.Entity<QuickAction>(quick =>
            {
                quick.HasOne(q => q.User).WithMany().HasForeignKey(q => q.UserId).OnDelete(DeleteBehavior.Cascade);
                quick.HasOne(q => q.Character).WithMany().HasForeignKey(q => q.CharacterId).OnDelete(DeleteBehavior.Cascade);
                quick.HasOne(q => q.Campaign).WithMany().HasForeignKey(q => q.CampaignId).OnDelete(DeleteBehavior.Cascade);
                quick.Property(q => q.ActionKey).HasMaxLength(120);
                quick.Property(q => q.Formula).HasMaxLength(30);
                quick.Property(q => q.Label).HasMaxLength(60);
                quick.HasIndex(q => new { q.UserId, q.CharacterId, q.CampaignId });
            });
        }
    }
}
