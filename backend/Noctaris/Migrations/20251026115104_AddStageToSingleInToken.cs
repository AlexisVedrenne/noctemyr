using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddStageToSingleInToken : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MapStageToken");

            migrationBuilder.DropColumn(
                name: "mediaFileId",
                table: "Tokens");

            migrationBuilder.AddColumn<Guid>(
                name: "StageId",
                table: "Tokens",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.CreateIndex(
                name: "IX_Tokens_StageId",
                table: "Tokens",
                column: "StageId");

            migrationBuilder.AddForeignKey(
                name: "FK_Tokens_MapStages_StageId",
                table: "Tokens",
                column: "StageId",
                principalTable: "MapStages",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Tokens_MapStages_StageId",
                table: "Tokens");

            migrationBuilder.DropIndex(
                name: "IX_Tokens_StageId",
                table: "Tokens");

            migrationBuilder.DropColumn(
                name: "StageId",
                table: "Tokens");

            migrationBuilder.AddColumn<Guid>(
                name: "mediaFileId",
                table: "Tokens",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "MapStageToken",
                columns: table => new
                {
                    StagesId = table.Column<Guid>(type: "uuid", nullable: false),
                    TokensId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MapStageToken", x => new { x.StagesId, x.TokensId });
                    table.ForeignKey(
                        name: "FK_MapStageToken_MapStages_StagesId",
                        column: x => x.StagesId,
                        principalTable: "MapStages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MapStageToken_Tokens_TokensId",
                        column: x => x.TokensId,
                        principalTable: "Tokens",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MapStageToken_TokensId",
                table: "MapStageToken",
                column: "TokensId");
        }
    }
}
