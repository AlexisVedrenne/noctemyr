using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddCampaignCharacters : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "CampaignCharacterId",
                table: "InventoryItems",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CampaignCharacters",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CampaignId = table.Column<Guid>(type: "uuid", nullable: false),
                    CharacterId = table.Column<Guid>(type: "uuid", nullable: false),
                    FolderId = table.Column<Guid>(type: "uuid", nullable: true),
                    AddedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    IsSynced = table.Column<bool>(type: "boolean", nullable: false),
                    SheetData = table.Column<string>(type: "jsonb", nullable: true),
                    TokenMediaFileId = table.Column<Guid>(type: "uuid", nullable: true),
                    WardrobeFolderId = table.Column<Guid>(type: "uuid", nullable: true),
                    TokenWidthCells = table.Column<double>(type: "double precision", nullable: false),
                    TokenHeightCells = table.Column<double>(type: "double precision", nullable: false),
                    TokenScaleRatio = table.Column<double>(type: "double precision", nullable: false),
                    TokenOpacity = table.Column<double>(type: "double precision", nullable: false),
                    VisionEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    VisionRangeMeters = table.Column<double>(type: "double precision", nullable: false),
                    VisionAngleDeg = table.Column<double>(type: "double precision", nullable: false),
                    VisionMode = table.Column<string>(type: "text", nullable: false),
                    LightEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    LightRangeMeters = table.Column<double>(type: "double precision", nullable: false),
                    LightAttenuationMeters = table.Column<double>(type: "double precision", nullable: false),
                    LightAngleDeg = table.Column<double>(type: "double precision", nullable: false),
                    LightColorHex = table.Column<string>(type: "text", nullable: false),
                    LightIntensity = table.Column<double>(type: "double precision", nullable: false),
                    LightAnimation = table.Column<string>(type: "text", nullable: false),
                    LightVisibilityRange = table.Column<double>(type: "double precision", nullable: false),
                    HideNameForPlayers = table.Column<bool>(type: "boolean", nullable: false),
                    TokensShareSheet = table.Column<bool>(type: "boolean", nullable: false),
                    TokensShareInventory = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CampaignCharacters", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CampaignCharacters_Campaigns_CampaignId",
                        column: x => x.CampaignId,
                        principalTable: "Campaigns",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CampaignCharacters_CharacterFolders_FolderId",
                        column: x => x.FolderId,
                        principalTable: "CharacterFolders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CampaignCharacters_Characters_CharacterId",
                        column: x => x.CharacterId,
                        principalTable: "Characters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_InventoryItems_CampaignCharacterId",
                table: "InventoryItems",
                column: "CampaignCharacterId");

            migrationBuilder.CreateIndex(
                name: "IX_CampaignCharacters_CampaignId_CharacterId",
                table: "CampaignCharacters",
                columns: new[] { "CampaignId", "CharacterId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CampaignCharacters_CharacterId",
                table: "CampaignCharacters",
                column: "CharacterId");

            migrationBuilder.CreateIndex(
                name: "IX_CampaignCharacters_FolderId",
                table: "CampaignCharacters",
                column: "FolderId");

            migrationBuilder.AddForeignKey(
                name: "FK_InventoryItems_CampaignCharacters_CampaignCharacterId",
                table: "InventoryItems",
                column: "CampaignCharacterId",
                principalTable: "CampaignCharacters",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_InventoryItems_CampaignCharacters_CampaignCharacterId",
                table: "InventoryItems");

            migrationBuilder.DropTable(
                name: "CampaignCharacters");

            migrationBuilder.DropIndex(
                name: "IX_InventoryItems_CampaignCharacterId",
                table: "InventoryItems");

            migrationBuilder.DropColumn(
                name: "CampaignCharacterId",
                table: "InventoryItems");
        }
    }
}
