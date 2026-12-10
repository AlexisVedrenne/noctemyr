using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddCharacterTypeOwner : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "OwnerId",
                table: "CharacterTypes",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_CharacterTypes_OwnerId",
                table: "CharacterTypes",
                column: "OwnerId");

            migrationBuilder.AddForeignKey(
                name: "FK_CharacterTypes_Users_OwnerId",
                table: "CharacterTypes",
                column: "OwnerId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CharacterTypes_Users_OwnerId",
                table: "CharacterTypes");

            migrationBuilder.DropIndex(
                name: "IX_CharacterTypes_OwnerId",
                table: "CharacterTypes");

            migrationBuilder.DropColumn(
                name: "OwnerId",
                table: "CharacterTypes");
        }
    }
}
