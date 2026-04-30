using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddMapPinPickedUpBy : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "PickedUpByCharacterId",
                table: "MapPins",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_MapPins_PickedUpByCharacterId",
                table: "MapPins",
                column: "PickedUpByCharacterId");

            migrationBuilder.AddForeignKey(
                name: "FK_MapPins_Characters_PickedUpByCharacterId",
                table: "MapPins",
                column: "PickedUpByCharacterId",
                principalTable: "Characters",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MapPins_Characters_PickedUpByCharacterId",
                table: "MapPins");

            migrationBuilder.DropIndex(
                name: "IX_MapPins_PickedUpByCharacterId",
                table: "MapPins");

            migrationBuilder.DropColumn(
                name: "PickedUpByCharacterId",
                table: "MapPins");
        }
    }
}
