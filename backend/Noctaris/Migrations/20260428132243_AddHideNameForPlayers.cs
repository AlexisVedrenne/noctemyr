using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddHideNameForPlayers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "HideNameForPlayers",
                table: "Characters",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HideNameForPlayers",
                table: "Characters");
        }
    }
}
