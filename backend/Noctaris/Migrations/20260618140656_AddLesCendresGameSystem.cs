using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddLesCendresGameSystem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "GameSystemDefinitions",
                columns: new[] { "Id", "ConfigJson", "CreatedAt", "Description", "IconUrl", "IsDeprecated", "IsVisible", "Key", "Label", "RulesContent", "SortOrder", "UpdatedAt" },
                values: new object[] { new Guid("a0000001-0000-0000-0000-000000000003"), null, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Post-apocalypse survie. 5 stats (modificateurs −1 à +3), résolution 2d6+mod. Ressources, Fatigue, Radiation et mutations permanentes.", null, false, true, "les-cendres", "Les Cendres", null, 2, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "GameSystemDefinitions",
                keyColumn: "Id",
                keyValue: new Guid("a0000001-0000-0000-0000-000000000003"));
        }
    }
}
