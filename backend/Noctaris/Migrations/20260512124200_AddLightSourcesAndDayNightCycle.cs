using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddLightSourcesAndDayNightCycle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "DayNightAffectsVision",
                table: "MapStages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "DayNightEnabled",
                table: "MapStages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<float>(
                name: "DayNightSpeed",
                table: "MapStages",
                type: "real",
                nullable: false,
                defaultValue: 0f);

            migrationBuilder.AddColumn<float>(
                name: "NightVisionMultiplier",
                table: "MapStages",
                type: "real",
                nullable: false,
                defaultValue: 0f);

            migrationBuilder.AddColumn<float>(
                name: "TimeOfDay",
                table: "MapStages",
                type: "real",
                nullable: false,
                defaultValue: 0f);

            migrationBuilder.CreateTable(
                name: "LightSources",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MapStageId = table.Column<Guid>(type: "uuid", nullable: false),
                    PositionX = table.Column<float>(type: "real", nullable: false),
                    PositionY = table.Column<float>(type: "real", nullable: false),
                    Label = table.Column<string>(type: "text", nullable: true),
                    ColorHex = table.Column<string>(type: "text", nullable: false),
                    RangeMeters = table.Column<float>(type: "real", nullable: false),
                    AttenuationMeters = table.Column<float>(type: "real", nullable: false),
                    Intensity = table.Column<float>(type: "real", nullable: false),
                    Animation = table.Column<string>(type: "text", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LightSources", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LightSources_MapStages_MapStageId",
                        column: x => x.MapStageId,
                        principalTable: "MapStages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LightSources_MapStageId",
                table: "LightSources",
                column: "MapStageId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LightSources");

            migrationBuilder.DropColumn(
                name: "DayNightAffectsVision",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "DayNightEnabled",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "DayNightSpeed",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "NightVisionMultiplier",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "TimeOfDay",
                table: "MapStages");
        }
    }
}
