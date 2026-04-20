using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddParamMapStageFogOfWar : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "FogColorHex",
                table: "MapStages",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<bool>(
                name: "FogEnabled",
                table: "MapStages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "FogExplorationEnabled",
                table: "MapStages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<double>(
                name: "FogExploredOpacity",
                table: "MapStages",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<int>(
                name: "FogResolution",
                table: "MapStages",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<double>(
                name: "FogUnexploredOpacity",
                table: "MapStages",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "FogColorHex",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "FogEnabled",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "FogExplorationEnabled",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "FogExploredOpacity",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "FogResolution",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "FogUnexploredOpacity",
                table: "MapStages");
        }
    }
}
