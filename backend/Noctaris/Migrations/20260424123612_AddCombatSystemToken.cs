using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddCombatSystemToken : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "TokenId",
                table: "CombatParticipants",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_CombatParticipants_TokenId",
                table: "CombatParticipants",
                column: "TokenId");

            migrationBuilder.AddForeignKey(
                name: "FK_CombatParticipants_Tokens_TokenId",
                table: "CombatParticipants",
                column: "TokenId",
                principalTable: "Tokens",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CombatParticipants_Tokens_TokenId",
                table: "CombatParticipants");

            migrationBuilder.DropIndex(
                name: "IX_CombatParticipants_TokenId",
                table: "CombatParticipants");

            migrationBuilder.DropColumn(
                name: "TokenId",
                table: "CombatParticipants");
        }
    }
}
