using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class MoveBossToCharacter : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsBoss",
                table: "Tokens");

            migrationBuilder.AddColumn<bool>(
                name: "IsBoss",
                table: "Characters",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsBoss",
                table: "CampaignCharacters",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsBoss",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "IsBoss",
                table: "CampaignCharacters");

            migrationBuilder.AddColumn<bool>(
                name: "IsBoss",
                table: "Tokens",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }
    }
}
