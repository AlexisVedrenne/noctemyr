using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddVestigiaGameSystem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "GameSystemDefinitions",
                columns: new[] { "Id", "ConfigJson", "CreatedAt", "Description", "IconUrl", "IsDeprecated", "IsVisible", "Key", "Label", "RulesContent", "SortOrder", "UpdatedAt" },
                values: new object[] { new Guid("a0000001-0000-0000-0000-000000000002"), null, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "Système narratif libre. 6 attributs (Force, Agilité, Intelligence, Instinct, Présence, Vitalité), pool d10, affinité tag.", null, false, true, "vestigia", "Vestigia", null, 1, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "GameSystemDefinitions",
                keyColumn: "Id",
                keyValue: new Guid("a0000001-0000-0000-0000-000000000002"));
        }
    }
}
