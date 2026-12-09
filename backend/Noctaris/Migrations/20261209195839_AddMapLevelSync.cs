using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddMapLevelSync : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "SyncDayNight",
                table: "Maps",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "SyncWeather",
                table: "Maps",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SyncDayNight",
                table: "Maps");

            migrationBuilder.DropColumn(
                name: "SyncWeather",
                table: "Maps");
        }
    }
}
