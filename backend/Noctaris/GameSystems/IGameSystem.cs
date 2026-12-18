using System.Text.Json;
using System.Text.Json.Nodes;

namespace Noctaris.GameSystems
{
    public interface IGameSystem
    {
        string Key { get; }
        /// <summary>Name (the front's game-systems/&lt;key&gt; carries the summary, logo and rules).</summary>
        string Label { get; }

        /// <summary>
        /// Recalcule les dérivés (pvMax, defense, manaMax...) à partir des stats.
        /// Prend le SheetData courant + un patch JSON partiel, retourne le SheetData complet mis à jour.
        /// </summary>
        string ComputeSheet(string? currentSheetData, string patchJson);

        /// <summary>
        /// Retourne la valeur de défense du personnage (pour les jets d'attaque).
        /// </summary>
        int GetDefense(string sheetData);

        /// <summary>
        /// Current / max HP of a sheet. Every current system stores them as pvCurrent / pvMax;
        /// override for a system that does not. Front mirror: adapter getHp.
        /// </summary>
        (int Current, int Max) GetHp(string? sheetData)
        {
            if (string.IsNullOrWhiteSpace(sheetData)) return (0, 0);
            var sheet = JsonNode.Parse(sheetData) as JsonObject;
            int Read(string key) => sheet?[key] is JsonValue v && v.TryGetValue<int>(out var i) ? i : 0;
            return (Read("pvCurrent"), Read("pvMax"));
        }

        /// <summary>Sheet of a character never saved: the system's defaults (what the sheet shows).</summary>
        string DefaultSheet() => ComputeSheet(null, "{}");

        /// <summary>Initiative die (d20 unless the system says otherwise). Front mirror: adapter getInitiativeDie.</summary>
        int InitiativeDie => 20;

        /// <summary>Initiative bonus read from a sheet. Front mirror: adapter getInitiativeBonus.</summary>
        int GetInitiativeBonus(string? sheetData) => 0;

        /// <summary>Sheet patch setting the current HP (ComputeSheet clamps it). Front mirror: adapter getHpPatch.</summary>
        string GetHpPatch(int current) => JsonSerializer.Serialize(new Dictionary<string, int> { ["pvCurrent"] = current });
    }
}
