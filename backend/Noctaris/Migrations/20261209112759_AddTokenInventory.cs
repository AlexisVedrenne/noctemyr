using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddTokenInventory : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "TokenId",
                table: "InventoryItems",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "TokensShareInventory",
                table: "Characters",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.CreateIndex(
                name: "IX_InventoryItems_TokenId",
                table: "InventoryItems",
                column: "TokenId");

            migrationBuilder.AddForeignKey(
                name: "FK_InventoryItems_Tokens_TokenId",
                table: "InventoryItems",
                column: "TokenId",
                principalTable: "Tokens",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_InventoryItems_Tokens_TokenId",
                table: "InventoryItems");

            migrationBuilder.DropIndex(
                name: "IX_InventoryItems_TokenId",
                table: "InventoryItems");

            migrationBuilder.DropColumn(
                name: "TokenId",
                table: "InventoryItems");

            migrationBuilder.DropColumn(
                name: "TokensShareInventory",
                table: "Characters");
        }
    }
}
