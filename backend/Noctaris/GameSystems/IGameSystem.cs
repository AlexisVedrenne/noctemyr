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

        /// <summary>
        /// Current / max HP read with the campaign's settings (a system whose maximum comes from a
        /// formula of its settings); by default the sheet's numbers.
        /// </summary>
        (int Current, int Max) GetHp(string? sheetData, string? config) => GetHp(sheetData);

        /// <summary>Patch applied with the campaign's settings (derived values); by default without them.</summary>
        string ComputeSheet(string? currentSheetData, string patchJson, string? config) => ComputeSheet(currentSheetData, patchJson);

        /// <summary>Sheet of a character never saved: the system's defaults (what the sheet shows).</summary>
        string DefaultSheet() => ComputeSheet(null, "{}");

        /// <summary>Initiative die (d20 unless the system says otherwise). Front mirror: adapter getInitiativeDie.</summary>
        int InitiativeDie => 20;

        /// <summary>Initiative bonus read from a sheet. Front mirror: adapter getInitiativeBonus.</summary>
        int GetInitiativeBonus(string? sheetData) => 0;

        /// <summary>
        /// Advantage (+1) or Disadvantage (−1) on the initiative roll read from a sheet (5E: armor without
        /// training); 0 = a single die. The server rolls two dice and keeps the higher / lower.
        /// </summary>
        int InitiativeEdge(string? sheetData) => 0;
        /// <summary>
        /// Campaign settings of the system (Campaign.GameSystemConfig, JSON) given to a new campaign;
        /// null = the system has none (every system but the generic one). <paramref name="english"/> =
        /// the GM's page is in English (Accept-Language): the starting names are written in English.
        /// </summary>
        string? DefaultConfig(bool english = false) => null;
        /// <summary>Checks and cleans the settings sent by the GM (normalized JSON); AppException 400 when invalid.</summary>
        string NormalizeConfig(string configJson) => throw new Exceptions.AppException("Ce système de jeu n'a pas de réglages.", 400);
        /// <summary>Initiative die with the campaign's settings (generic: chosen by the GM).</summary>
        int InitiativeDieFor(string? config) => InitiativeDie;
        /// <summary>Initiative bonus with the campaign's settings (generic: the stat chosen by the GM).</summary>
        int GetInitiativeBonus(string? sheetData, string? config) => GetInitiativeBonus(sheetData);

        /// <summary>
        /// Sheet patch for damage / healing in combat when the system has its own rule (5E: Temporary
        /// Hit Points first, Death Saving Throw failure at 0 HP); null = set the current HP (GetHpPatch).
        /// </summary>
        string? HpChangePatch(string? sheetData, int amount, bool heal) => null;

        /// <summary>Sheet patch setting the current HP (ComputeSheet clamps it). Front mirror: adapter getHpPatch.</summary>
        string GetHpPatch(int current) => JsonSerializer.Serialize(new Dictionary<string, int> { ["pvCurrent"] = current });

        /// <summary>
        /// Sheet of a new token that gets its own copy (character not linked to its tokens): a system may change it
        /// (5E: a creature's Hit Points rolled). Default: the copy as it is.
        /// </summary>
        string? NewTokenSheet(string? sheetData) => sheetData;
    }
}
