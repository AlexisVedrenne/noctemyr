using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddWeather : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<float>(
                name: "WeatherIntensity",
                table: "MapStages",
                type: "real",
                nullable: false,
                defaultValue: 0f);

            migrationBuilder.AddColumn<bool>(
                name: "WeatherSoundEnabled",
                table: "MapStages",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<float>(
                name: "WeatherSoundVolume",
                table: "MapStages",
                type: "real",
                nullable: false,
                defaultValue: 0f);

            migrationBuilder.AddColumn<string>(
                name: "WeatherType",
                table: "MapStages",
                type: "text",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "WeatherIntensity",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "WeatherSoundEnabled",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "WeatherSoundVolume",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "WeatherType",
                table: "MapStages");
        }
    }
}
