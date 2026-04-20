using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddExplorationHistory : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ExplorationHistories",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CharacterId = table.Column<Guid>(type: "uuid", nullable: false),
                    MapStageId = table.Column<Guid>(type: "uuid", nullable: false),
                    ExploredCirclesJson = table.Column<string>(type: "jsonb", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ExplorationHistories", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ExplorationHistories_Characters_CharacterId",
                        column: x => x.CharacterId,
                        principalTable: "Characters",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ExplorationHistories_MapStages_MapStageId",
                        column: x => x.MapStageId,
                        principalTable: "MapStages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ExplorationHistories_CharacterId",
                table: "ExplorationHistories",
                column: "CharacterId");

            migrationBuilder.CreateIndex(
                name: "IX_ExplorationHistories_MapStageId",
                table: "ExplorationHistories",
                column: "MapStageId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ExplorationHistories");
        }
    }
}
