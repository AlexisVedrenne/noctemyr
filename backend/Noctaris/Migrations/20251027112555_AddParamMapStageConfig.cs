using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddParamMapStageConfig : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "mediaFileId",
                table: "MapStages",
                newName: "MediaFileId");

            migrationBuilder.AddColumn<double>(
                name: "AmbientBrightness",
                table: "MapStages",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<string>(
                name: "AmbientColor",
                table: "MapStages",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<double>(
                name: "AmbientSaturation",
                table: "MapStages",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "AmbientVolume",
                table: "MapStages",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "GlobalLightAngle",
                table: "MapStages",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<string>(
                name: "GlobalLightColor",
                table: "MapStages",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<bool>(
                name: "GlobalLightEnabled",
                table: "MapStages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<double>(
                name: "GlobalLightIntensity",
                table: "MapStages",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AmbientBrightness",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "AmbientColor",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "AmbientSaturation",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "AmbientVolume",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "GlobalLightAngle",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "GlobalLightColor",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "GlobalLightEnabled",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "GlobalLightIntensity",
                table: "MapStages");

            migrationBuilder.RenameColumn(
                name: "MediaFileId",
                table: "MapStages",
                newName: "mediaFileId");
        }
    }
}
