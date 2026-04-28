using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class AddTokenConditions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ConditionDefinitions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Key = table.Column<string>(type: "text", nullable: false),
                    Label = table.Column<string>(type: "text", nullable: false),
                    IconMdi = table.Column<string>(type: "text", nullable: false),
                    Color = table.Column<string>(type: "text", nullable: false),
                    AnimationType = table.Column<string>(type: "text", nullable: false),
                    AnimationSpeed = table.Column<string>(type: "text", nullable: false),
                    ShowAura = table.Column<bool>(type: "boolean", nullable: false),
                    AuraSize = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ConditionDefinitions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "TokenConditions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TokenId = table.Column<Guid>(type: "uuid", nullable: false),
                    ConditionDefinitionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Source = table.Column<string>(type: "text", nullable: true),
                    Duration = table.Column<int>(type: "integer", nullable: true),
                    AppliedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TokenConditions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TokenConditions_ConditionDefinitions_ConditionDefinitionId",
                        column: x => x.ConditionDefinitionId,
                        principalTable: "ConditionDefinitions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_TokenConditions_Tokens_TokenId",
                        column: x => x.TokenId,
                        principalTable: "Tokens",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "ConditionDefinitions",
                columns: new[] { "Id", "AnimationSpeed", "AnimationType", "AuraSize", "Color", "CreatedAt", "IconMdi", "Key", "Label", "ShowAura", "UpdatedAt" },
                values: new object[,]
                {
                    { new Guid("c0000001-0000-0000-0000-000000000001"), "slow", "pulse", "small", "#4caf50", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-skull-crossbones", "poisoned", "Empoisonné", true, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000002"), "fast", "pulse", "medium", "#ff5722", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-fire", "burning", "En feu", true, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000003"), "slow", "glow", "small", "#64b5f6", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-snowflake", "frozen", "Gelé", true, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000004"), "slow", "rotate", "small", "#ffeb3b", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-star-circle", "stunned", "Étourdi", false, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000005"), "normal", "none", "small", "#9e9e9e", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-eye-off", "blinded", "Aveuglé", false, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000006"), "normal", "none", "small", "#b0bec5", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-eye-off-outline", "invisible", "Invisible", false, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000007"), "slow", "glow", "medium", "#ffd54f", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-star-four-points", "blessed", "Béni", true, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000008"), "slow", "pulse", "small", "#7b1fa2", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-skull", "cursed", "Maudit", true, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000009"), "fast", "shake", "small", "#ef9a9a", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-ghost", "frightened", "Effrayé", false, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000010"), "normal", "none", "small", "#a1887f", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-account-arrow-down", "prone", "À terre", false, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000011"), "normal", "none", "small", "#ff8f00", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-link-variant", "restrained", "Entravé", false, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { new Guid("c0000001-0000-0000-0000-000000000012"), "slow", "glow", "small", "#80deea", new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "mdi-brain", "concentrating", "Concentration", true, new DateTime(2025, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) }
                });

            migrationBuilder.CreateIndex(
                name: "IX_ConditionDefinitions_Key",
                table: "ConditionDefinitions",
                column: "Key",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TokenConditions_ConditionDefinitionId",
                table: "TokenConditions",
                column: "ConditionDefinitionId");

            migrationBuilder.CreateIndex(
                name: "IX_TokenConditions_TokenId",
                table: "TokenConditions",
                column: "TokenId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TokenConditions");

            migrationBuilder.DropTable(
                name: "ConditionDefinitions");
        }
    }
}
