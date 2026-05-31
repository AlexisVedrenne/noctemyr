using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddAmbientAudio : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "AmbientAudioFileId",
                table: "MapStages",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AmbientAudioYoutubeUrl",
                table: "MapStages",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AmbientAudioFileId",
                table: "MapStages");

            migrationBuilder.DropColumn(
                name: "AmbientAudioYoutubeUrl",
                table: "MapStages");
        }
    }
}
