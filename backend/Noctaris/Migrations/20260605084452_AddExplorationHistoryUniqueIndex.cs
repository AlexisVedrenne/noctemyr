using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddExplorationHistoryUniqueIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ExplorationHistories_CharacterId",
                table: "ExplorationHistories");

            migrationBuilder.CreateIndex(
                name: "IX_ExplorationHistories_CharacterId_MapStageId",
                table: "ExplorationHistories",
                columns: new[] { "CharacterId", "MapStageId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ExplorationHistories_CharacterId_MapStageId",
                table: "ExplorationHistories");

            migrationBuilder.CreateIndex(
                name: "IX_ExplorationHistories_CharacterId",
                table: "ExplorationHistories",
                column: "CharacterId");
        }
    }
}
