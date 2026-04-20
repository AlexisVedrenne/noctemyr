using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddFullConfigCharacter : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "mediaFileId",
                table: "Characters",
                newName: "MediaFileId");

            migrationBuilder.AddColumn<double>(
                name: "LightAngleDeg",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<string>(
                name: "LightAnimation",
                table: "Characters",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<double>(
                name: "LightAttenuationMeters",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<string>(
                name: "LightColorHex",
                table: "Characters",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<bool>(
                name: "LightEnabled",
                table: "Characters",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<double>(
                name: "LightIntensity",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "LightRangeMeters",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "TokenHeightCells",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<Guid>(
                name: "TokenMediaFileId",
                table: "Characters",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "TokenOpacity",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "TokenScaleRatio",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "TokenWidthCells",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<double>(
                name: "VisionAngleDeg",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<bool>(
                name: "VisionEnabled",
                table: "Characters",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "VisionMode",
                table: "Characters",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<double>(
                name: "VisionRangeMeters",
                table: "Characters",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LightAngleDeg",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "LightAnimation",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "LightAttenuationMeters",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "LightColorHex",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "LightEnabled",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "LightIntensity",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "LightRangeMeters",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "TokenHeightCells",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "TokenMediaFileId",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "TokenOpacity",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "TokenScaleRatio",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "TokenWidthCells",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "VisionAngleDeg",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "VisionEnabled",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "VisionMode",
                table: "Characters");

            migrationBuilder.DropColumn(
                name: "VisionRangeMeters",
                table: "Characters");

            migrationBuilder.RenameColumn(
                name: "MediaFileId",
                table: "Characters",
                newName: "mediaFileId");
        }
    }
}
