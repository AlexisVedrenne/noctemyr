using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddStagePortals : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "StagePortals",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SourceStageId = table.Column<Guid>(type: "uuid", nullable: false),
                    TargetStageId = table.Column<Guid>(type: "uuid", nullable: false),
                    PosX = table.Column<float>(type: "real", nullable: false),
                    PosY = table.Column<float>(type: "real", nullable: false),
                    TargetX = table.Column<float>(type: "real", nullable: false),
                    TargetY = table.Column<float>(type: "real", nullable: false),
                    Label = table.Column<string>(type: "text", nullable: true),
                    Icon = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StagePortals", x => x.Id);
                    table.ForeignKey(
                        name: "FK_StagePortals_MapStages_SourceStageId",
                        column: x => x.SourceStageId,
                        principalTable: "MapStages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_StagePortals_MapStages_TargetStageId",
                        column: x => x.TargetStageId,
                        principalTable: "MapStages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_StagePortals_SourceStageId",
                table: "StagePortals",
                column: "SourceStageId");

            migrationBuilder.CreateIndex(
                name: "IX_StagePortals_TargetStageId",
                table: "StagePortals",
                column: "TargetStageId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "StagePortals");
        }
    }
}
