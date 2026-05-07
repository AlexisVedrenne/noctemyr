using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class FixStagePortalCascadeDelete : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_StagePortals_MapStages_TargetStageId",
                table: "StagePortals");

            migrationBuilder.AddForeignKey(
                name: "FK_StagePortals_MapStages_TargetStageId",
                table: "StagePortals",
                column: "TargetStageId",
                principalTable: "MapStages",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_StagePortals_MapStages_TargetStageId",
                table: "StagePortals");

            migrationBuilder.AddForeignKey(
                name: "FK_StagePortals_MapStages_TargetStageId",
                table: "StagePortals",
                column: "TargetStageId",
                principalTable: "MapStages",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
