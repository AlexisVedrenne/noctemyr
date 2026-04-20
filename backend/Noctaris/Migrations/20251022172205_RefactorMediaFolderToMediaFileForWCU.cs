using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class RefactorMediaFolderToMediaFileForWCU : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MediaFiles_Users_UploadedById",
                table: "MediaFiles");

            migrationBuilder.DropForeignKey(
                name: "FK_MediaFolders_Campaigns_CampaignId",
                table: "MediaFolders");

            migrationBuilder.DropForeignKey(
                name: "FK_MediaFolders_Worlds_WorldId",
                table: "MediaFolders");

            migrationBuilder.DropIndex(
                name: "IX_MediaFolders_CampaignId",
                table: "MediaFolders");

            migrationBuilder.DropIndex(
                name: "IX_MediaFolders_WorldId",
                table: "MediaFolders");

            migrationBuilder.DropIndex(
                name: "IX_MediaFiles_UploadedById",
                table: "MediaFiles");

            migrationBuilder.DropColumn(
                name: "CampaignId",
                table: "MediaFolders");

            migrationBuilder.DropColumn(
                name: "WorldId",
                table: "MediaFolders");

            migrationBuilder.AddColumn<Guid>(
                name: "CoverId",
                table: "Worlds",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "PictureId",
                table: "Users",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "CoverId",
                table: "Campaigns",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Worlds_CoverId",
                table: "Worlds",
                column: "CoverId");

            migrationBuilder.CreateIndex(
                name: "IX_Users_PictureId",
                table: "Users",
                column: "PictureId");

            migrationBuilder.CreateIndex(
                name: "IX_Campaigns_CoverId",
                table: "Campaigns",
                column: "CoverId");

            migrationBuilder.AddForeignKey(
                name: "FK_Campaigns_MediaFiles_CoverId",
                table: "Campaigns",
                column: "CoverId",
                principalTable: "MediaFiles",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_Users_MediaFiles_PictureId",
                table: "Users",
                column: "PictureId",
                principalTable: "MediaFiles",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_Worlds_MediaFiles_CoverId",
                table: "Worlds",
                column: "CoverId",
                principalTable: "MediaFiles",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Campaigns_MediaFiles_CoverId",
                table: "Campaigns");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_MediaFiles_PictureId",
                table: "Users");

            migrationBuilder.DropForeignKey(
                name: "FK_Worlds_MediaFiles_CoverId",
                table: "Worlds");

            migrationBuilder.DropIndex(
                name: "IX_Worlds_CoverId",
                table: "Worlds");

            migrationBuilder.DropIndex(
                name: "IX_Users_PictureId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Campaigns_CoverId",
                table: "Campaigns");

            migrationBuilder.DropColumn(
                name: "CoverId",
                table: "Worlds");

            migrationBuilder.DropColumn(
                name: "PictureId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "CoverId",
                table: "Campaigns");

            migrationBuilder.AddColumn<Guid>(
                name: "CampaignId",
                table: "MediaFolders",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "WorldId",
                table: "MediaFolders",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_MediaFolders_CampaignId",
                table: "MediaFolders",
                column: "CampaignId");

            migrationBuilder.CreateIndex(
                name: "IX_MediaFolders_WorldId",
                table: "MediaFolders",
                column: "WorldId");

            migrationBuilder.CreateIndex(
                name: "IX_MediaFiles_UploadedById",
                table: "MediaFiles",
                column: "UploadedById");

            migrationBuilder.AddForeignKey(
                name: "FK_MediaFiles_Users_UploadedById",
                table: "MediaFiles",
                column: "UploadedById",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_MediaFolders_Campaigns_CampaignId",
                table: "MediaFolders",
                column: "CampaignId",
                principalTable: "Campaigns",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_MediaFolders_Worlds_WorldId",
                table: "MediaFolders",
                column: "WorldId",
                principalTable: "Worlds",
                principalColumn: "Id");
        }
    }
}
