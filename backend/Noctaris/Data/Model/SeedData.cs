using Microsoft.EntityFrameworkCore;
using Noctaris.Entities;

namespace Noctaris.Data.Model
{
    /// <summary>Rows every instance starts with (written by the migrations): roles, conditions, game systems.</summary>
    internal static class SeedData
    {
        public static void Configure(ModelBuilder modelBuilder)
        {
            var utcDate = DateTime.SpecifyKind(new DateTime(2025, 1, 1), DateTimeKind.Utc);

            modelBuilder.Entity<GameSystemDefinition>().HasData(
                new GameSystemDefinition
                {
                    Id = Guid.Parse("a0000001-0000-0000-0000-000000000001"),
                    Key = "simple-jdr",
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
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("22222222-2222-2222-2222-222222222222"),
                    Name = "Admin",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                },
                new Role
                {
                    Id = Guid.Parse("33333333-3333-3333-3333-333333333333"),
                    Name = "Player",
                    CreatedAt = utcDate,
                    UpdatedAt = utcDate,
                    IsEnable = true,
                }
            );
        }
    }
}
