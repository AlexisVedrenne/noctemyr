using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddPortalReturnPortalId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ReturnPortalId",
                table: "StagePortals",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_StagePortals_ReturnPortalId",
                table: "StagePortals",
                column: "ReturnPortalId");

            migrationBuilder.AddForeignKey(
                name: "FK_StagePortals_StagePortals_ReturnPortalId",
                table: "StagePortals",
                column: "ReturnPortalId",
                principalTable: "StagePortals",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_StagePortals_StagePortals_ReturnPortalId",
                table: "StagePortals");

            migrationBuilder.DropIndex(
                name: "IX_StagePortals_ReturnPortalId",
                table: "StagePortals");

            migrationBuilder.DropColumn(
                name: "ReturnPortalId",
                table: "StagePortals");
        }
    }
}
