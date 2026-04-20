using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddIdMediaFileAndNotObject : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MediaFolders_Characters_CharacterId",
                table: "MediaFolders");

            migrationBuilder.DropForeignKey(
                name: "FK_MediaFolders_MapStages_MapStageId",
                table: "MediaFolders");

            migrationBuilder.DropForeignKey(
                name: "FK_MediaFolders_Tokens_TokenId",
                table: "MediaFolders");

            migrationBuilder.DropIndex(
                name: "IX_MediaFolders_CharacterId",
                table: "MediaFolders");

            migrationBuilder.DropIndex(
                name: "IX_MediaFolders_MapStageId",
                table: "MediaFolders");

            migrationBuilder.DropIndex(
                name: "IX_MediaFolders_TokenId",
                table: "MediaFolders");

            migrationBuilder.DropColumn(
                name: "CharacterId",
                table: "MediaFolders");

            migrationBuilder.DropColumn(
                name: "MapStageId",
                table: "MediaFolders");

            migrationBuilder.DropColumn(
                name: "TokenId",
                table: "MediaFolders");

            migrationBuilder.AddColumn<Guid>(
                name: "mediaFileId",
                table: "Tokens",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "mediaFileId",
                table: "MapStages",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "mediaFileId",
                table: "Characters",
                type: "uuid",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "mediaFileId",
                table: "Tokens");

            migrationBuilder.DropColumn(
                name: "mediaFileId",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "mediaFileId",
                table: "Characters");

            migrationBuilder.AddColumn<Guid>(
                name: "CharacterId",
                table: "MediaFolders",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "MapStageId",
                table: "MediaFolders",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "TokenId",
                table: "MediaFolders",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_MediaFolders_CharacterId",
                table: "MediaFolders",
                column: "CharacterId");

            migrationBuilder.CreateIndex(
                name: "IX_MediaFolders_MapStageId",
                table: "MediaFolders",
                column: "MapStageId");

            migrationBuilder.CreateIndex(
                name: "IX_MediaFolders_TokenId",
                table: "MediaFolders",
                column: "TokenId");

            migrationBuilder.AddForeignKey(
                name: "FK_MediaFolders_Characters_CharacterId",
                table: "MediaFolders",
                column: "CharacterId",
                principalTable: "Characters",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_MediaFolders_MapStages_MapStageId",
                table: "MediaFolders",
                column: "MapStageId",
                principalTable: "MapStages",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_MediaFolders_Tokens_TokenId",
                table: "MediaFolders",
                column: "TokenId",
                principalTable: "Tokens",
                principalColumn: "Id");
        }
    }
}
