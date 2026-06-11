using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddCharacterFolders : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "FolderId",
                table: "Characters",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CharacterFolders",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CampaignId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    ParentFolderId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CharacterFolders", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CharacterFolders_Campaigns_CampaignId",
                        column: x => x.CampaignId,
                        principalTable: "Campaigns",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CharacterFolders_CharacterFolders_ParentFolderId",
                        column: x => x.ParentFolderId,
                        principalTable: "CharacterFolders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Characters_FolderId",
                table: "Characters",
                column: "FolderId");

            migrationBuilder.CreateIndex(
                name: "IX_CharacterFolders_CampaignId",
                table: "CharacterFolders",
                column: "CampaignId");

            migrationBuilder.CreateIndex(
                name: "IX_CharacterFolders_ParentFolderId",
                table: "CharacterFolders",
                column: "ParentFolderId");

            migrationBuilder.AddForeignKey(
                name: "FK_Characters_CharacterFolders_FolderId",
                table: "Characters",
                column: "FolderId",
                principalTable: "CharacterFolders",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Characters_CharacterFolders_FolderId",
                table: "Characters");

            migrationBuilder.DropTable(
                name: "CharacterFolders");

            migrationBuilder.DropIndex(
                name: "IX_Characters_FolderId",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "FolderId",
                table: "Characters");
        }
    }
}
