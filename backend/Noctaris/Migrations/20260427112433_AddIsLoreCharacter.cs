using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddIsLoreCharacter : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "CharacterId",
                table: "LoreArticles",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsLore",
                table: "Characters",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateIndex(
                name: "IX_LoreArticles_CharacterId",
                table: "LoreArticles",
                column: "CharacterId");

            migrationBuilder.AddForeignKey(
                name: "FK_LoreArticles_Characters_CharacterId",
                table: "LoreArticles",
                column: "CharacterId",
                principalTable: "Characters",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_LoreArticles_Characters_CharacterId",
                table: "LoreArticles");

            migrationBuilder.DropIndex(
                name: "IX_LoreArticles_CharacterId",
                table: "LoreArticles");

            migrationBuilder.DropColumn(
                name: "CharacterId",
                table: "LoreArticles");

            migrationBuilder.DropColumn(
                name: "IsLore",
                table: "Characters");
        }
    }
}
