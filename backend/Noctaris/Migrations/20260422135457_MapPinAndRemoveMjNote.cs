using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class MapPinAndRemoveMjNote : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MjNotes");

            migrationBuilder.CreateTable(
                name: "MapPins",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MapStageId = table.Column<Guid>(type: "uuid", nullable: false),
                    PosX = table.Column<float>(type: "real", nullable: false),
                    PosY = table.Column<float>(type: "real", nullable: false),
                    Type = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: true),
                    Content = table.Column<string>(type: "text", nullable: true),
                    MediaFileId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsVisibleToPlayers = table.Column<bool>(type: "boolean", nullable: false),
                    IsClickable = table.Column<bool>(type: "boolean", nullable: false),
                    TriggerOnApproach = table.Column<bool>(type: "boolean", nullable: false),
                    TriggerMaxCount = table.Column<int>(type: "integer", nullable: true),
                    TriggerRadius = table.Column<float>(type: "real", nullable: false),
                    AuthorId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MapPins", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MapPins_MapStages_MapStageId",
                        column: x => x.MapStageId,
                        principalTable: "MapStages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MapPins_MediaFiles_MediaFileId",
                        column: x => x.MediaFileId,
                        principalTable: "MediaFiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_MapPins_Users_AuthorId",
                        column: x => x.AuthorId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MapPinTriggerLogs",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MapPinId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    TriggerCount = table.Column<int>(type: "integer", nullable: false),
                    LastTriggeredAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MapPinTriggerLogs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MapPinTriggerLogs_MapPins_MapPinId",
                        column: x => x.MapPinId,
                        principalTable: "MapPins",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MapPinTriggerLogs_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MapPins_AuthorId",
                table: "MapPins",
                column: "AuthorId");

            migrationBuilder.CreateIndex(
                name: "IX_MapPins_MapStageId",
                table: "MapPins",
                column: "MapStageId");

            migrationBuilder.CreateIndex(
                name: "IX_MapPins_MediaFileId",
                table: "MapPins",
                column: "MediaFileId");

            migrationBuilder.CreateIndex(
                name: "IX_MapPinTriggerLogs_MapPinId_UserId",
                table: "MapPinTriggerLogs",
                columns: new[] { "MapPinId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MapPinTriggerLogs_UserId",
                table: "MapPinTriggerLogs",
                column: "UserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MapPinTriggerLogs");

            migrationBuilder.DropTable(
                name: "MapPins");

            migrationBuilder.CreateTable(
                name: "MjNotes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MapStageId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Content = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MjNotes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MjNotes_MapStages_MapStageId",
                        column: x => x.MapStageId,
                        principalTable: "MapStages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MjNotes_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MjNotes_MapStageId_UserId",
                table: "MjNotes",
                columns: new[] { "MapStageId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MjNotes_UserId",
                table: "MjNotes",
                column: "UserId");
        }
    }
}
