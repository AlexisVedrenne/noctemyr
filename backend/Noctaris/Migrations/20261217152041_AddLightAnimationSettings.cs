using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddLightAnimationSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<float>(
                name: "AnimationIntensity",
                table: "LightSources",
                type: "real",
                nullable: false,
                defaultValue: 0f);

            migrationBuilder.AddColumn<float>(
                name: "AnimationSpeed",
                table: "LightSources",
                type: "real",
                nullable: false,
                defaultValue: 0f);

            migrationBuilder.AddColumn<double>(
                name: "LightAnimationIntensity",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "LightAnimationSpeed",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "LightAnimationIntensity",
                table: "CampaignCharacters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "LightAnimationSpeed",
                table: "CampaignCharacters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AnimationIntensity",
                table: "LightSources");

            migrationBuilder.DropColumn(
                name: "AnimationSpeed",
                table: "LightSources");

            migrationBuilder.DropColumn(
                name: "LightAnimationIntensity",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "LightAnimationSpeed",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "LightAnimationIntensity",
                table: "CampaignCharacters");

            migrationBuilder.DropColumn(
                name: "LightAnimationSpeed",
                table: "CampaignCharacters");
        }
    }
}
