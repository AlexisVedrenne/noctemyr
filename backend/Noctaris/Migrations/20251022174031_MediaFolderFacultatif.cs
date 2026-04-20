using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class MediaFolderFacultatif : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MediaFiles_MediaFolders_FolderId",
                table: "MediaFiles");

            migrationBuilder.AlterColumn<Guid>(
                name: "FolderId",
                table: "MediaFiles",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.CreateTable(
                name: "MediaFileLinks",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TargetType = table.Column<string>(type: "text", nullable: false),
                    TargetId = table.Column<Guid>(type: "uuid", nullable: false),
                    FileId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MediaFileLinks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MediaFileLinks_MediaFiles_FileId",
                        column: x => x.FileId,
                        principalTable: "MediaFiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MediaFileLinks_FileId",
                table: "MediaFileLinks",
                column: "FileId");

            migrationBuilder.AddForeignKey(
                name: "FK_MediaFiles_MediaFolders_FolderId",
                table: "MediaFiles",
                column: "FolderId",
                principalTable: "MediaFolders",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MediaFiles_MediaFolders_FolderId",
                table: "MediaFiles");

            migrationBuilder.DropTable(
                name: "MediaFileLinks");

            migrationBuilder.AlterColumn<Guid>(
                name: "FolderId",
                table: "MediaFiles",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AddForeignKey(
                name: "FK_MediaFiles_MediaFolders_FolderId",
                table: "MediaFiles",
                column: "FolderId",
                principalTable: "MediaFolders",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
