using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Noctaris.Migrations
{
    /// <inheritdoc />
    public partial class SlimGameSystemDefinition : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ConfigJson",
                table: "GameSystemDefinitions");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "GameSystemDefinitions");

            migrationBuilder.DropColumn(
                name: "IconUrl",
                table: "GameSystemDefinitions");

            migrationBuilder.DropColumn(
                name: "Label",
                table: "GameSystemDefinitions");

            migrationBuilder.DropColumn(
                name: "RulesContent",
                table: "GameSystemDefinitions");

            migrationBuilder.UpdateData(
                table: "Roles",
                keyColumn: "Id",
                keyValue: new Guid("11111111-1111-1111-1111-111111111111"),
                column: "Description",
                value: null);

            migrationBuilder.UpdateData(
                table: "Roles",
                keyColumn: "Id",
                keyValue: new Guid("22222222-2222-2222-2222-222222222222"),
                column: "Description",
                value: null);

            migrationBuilder.UpdateData(
                table: "Roles",
                keyColumn: "Id",
                keyValue: new Guid("33333333-3333-3333-3333-333333333333"),
                column: "Description",
                value: null);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ConfigJson",
                table: "GameSystemDefinitions",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "GameSystemDefinitions",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "IconUrl",
                table: "GameSystemDefinitions",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Label",
                table: "GameSystemDefinitions",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "RulesContent",
                table: "GameSystemDefinitions",
                type: "text",
                nullable: true);

            migrationBuilder.UpdateData(
                table: "GameSystemDefinitions",
                keyColumn: "Id",
                keyValue: new Guid("a0000001-0000-0000-0000-000000000001"),
                columns: new[] { "ConfigJson", "Description", "IconUrl", "Label", "RulesContent" },
                values: new object[] { null, "Système généraliste minimaliste. 4 stats (Force, Agilité, Esprit, Social), pool de 12 points, PV, Mana, Défense.", null, "Simple JDR", null });

            migrationBuilder.UpdateData(
                table: "GameSystemDefinitions",
                keyColumn: "Id",
                keyValue: new Guid("a0000001-0000-0000-0000-000000000002"),
                columns: new[] { "ConfigJson", "Description", "IconUrl", "Label", "RulesContent" },
                values: new object[] { null, "Système narratif libre. 6 attributs (Force, Agilité, Intelligence, Instinct, Présence, Vitalité), pool d10, affinité tag.", null, "Vestigia", null });

            migrationBuilder.UpdateData(
                table: "GameSystemDefinitions",
                keyColumn: "Id",
                keyValue: new Guid("a0000001-0000-0000-0000-000000000003"),
                columns: new[] { "ConfigJson", "Description", "IconUrl", "Label", "RulesContent" },
                values: new object[] { null, "Post-apocalypse survie. 5 stats (modificateurs −1 à +3), résolution 2d6+mod. Ressources, Fatigue, Radiation et mutations permanentes.", null, "Les Cendres", null });

            migrationBuilder.UpdateData(
                table: "Roles",
                keyColumn: "Id",
                keyValue: new Guid("11111111-1111-1111-1111-111111111111"),
                column: "Description",
                value: "Accès total : gestion des utilisateurs, invitations, tous les univers.");

            migrationBuilder.UpdateData(
                table: "Roles",
                keyColumn: "Id",
                keyValue: new Guid("22222222-2222-2222-2222-222222222222"),
                column: "Description",
                value: "Peut créer et gérer ses propres univers, campagnes et personnages.");

            migrationBuilder.UpdateData(
                table: "Roles",
                keyColumn: "Id",
                keyValue: new Guid("33333333-3333-3333-3333-333333333333"),
                column: "Description",
                value: "Peut rejoindre des campagnes et consulter le lore public.");
        }
    }
}
