using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddCombatParticipantTokenUniqueIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CombatParticipants_CombatSessionId",
                table: "CombatParticipants");

            migrationBuilder.CreateIndex(
                name: "IX_CombatParticipants_CombatSessionId_TokenId",
                table: "CombatParticipants",
                columns: new[] { "CombatSessionId", "TokenId" },
                unique: true,
                filter: "\"TokenId\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CombatParticipants_CombatSessionId_TokenId",
                table: "CombatParticipants");

            migrationBuilder.CreateIndex(
                name: "IX_CombatParticipants_CombatSessionId",
                table: "CombatParticipants",
                column: "CombatSessionId");
        }
    }
}
