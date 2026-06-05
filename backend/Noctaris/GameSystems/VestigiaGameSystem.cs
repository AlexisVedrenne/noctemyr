using System.Text.Json;
using System.Text.Json.Nodes;

namespace Noctaris.GameSystems
{
    public class VestigiaGameSystem : IGameSystem
    {
        public string Key => "vestigia";
        public string Label => "Vestigia";
        public string? Description => "Système narratif libre. 6 attributs, pool d10, 50% succès par dé. Affinité = tag narratif, pas de classe fixe.";

        private static readonly JsonSerializerOptions _readOpts  = new() { PropertyNameCaseInsensitive = true };
        private static readonly JsonSerializerOptions _writeOpts = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

        public string ComputeSheet(string? currentSheetData, string patchJson)
        {
            var sheet = string.IsNullOrEmpty(currentSheetData)
                ? DefaultSheet()
                : JsonSerializer.Deserialize<VestigiaSheet>(currentSheetData, _readOpts) ?? DefaultSheet();

            ApplyPatch(sheet, patchJson);

            // Dérivés
            sheet.PvMax         = 30 + sheet.Vitalite * 2;
            sheet.EnduranceMax  = 20 + sheet.Intelligence * 3;

            // Clamp ressources
            sheet.PvCurrent         = Math.Clamp(sheet.PvCurrent,         0, sheet.PvMax);
            sheet.EnduranceCurrent  = Math.Clamp(sheet.EnduranceCurrent,  0, sheet.EnduranceMax);
            sheet.Resistance        = Math.Max(sheet.Resistance, 0);

            return JsonSerializer.Serialize(sheet, _writeOpts);
        }

        public int GetDefense(string sheetData)
        {
            var sheet = JsonSerializer.Deserialize<VestigiaSheet>(sheetData, _readOpts);
            return sheet?.Resistance ?? 0;
        }

        private static void ApplyPatch(VestigiaSheet target, string patchJson)
        {
            var node = JsonNode.Parse(patchJson);
            if (node is not JsonObject obj) return;

            if (obj.ContainsKey("force"))               target.Force            = obj["force"]!.GetValue<int>();
            if (obj.ContainsKey("agilite"))             target.Agilite          = obj["agilite"]!.GetValue<int>();
            if (obj.ContainsKey("intelligence"))        target.Intelligence     = obj["intelligence"]!.GetValue<int>();
            if (obj.ContainsKey("instinct"))            target.Instinct         = obj["instinct"]!.GetValue<int>();
            if (obj.ContainsKey("presence"))            target.Presence         = obj["presence"]!.GetValue<int>();
            if (obj.ContainsKey("vitalite"))            target.Vitalite         = obj["vitalite"]!.GetValue<int>();
            if (obj.ContainsKey("pvCurrent"))           target.PvCurrent        = obj["pvCurrent"]!.GetValue<int>();
            if (obj.ContainsKey("enduranceCurrent"))    target.EnduranceCurrent = obj["enduranceCurrent"]!.GetValue<int>();
            if (obj.ContainsKey("resistance"))          target.Resistance       = obj["resistance"]!.GetValue<int>();
            if (obj.ContainsKey("affinity"))            target.Affinity         = obj["affinity"]?.GetValue<string>();
            if (obj.ContainsKey("statPool"))            target.StatPool         = Math.Clamp(obj["statPool"]!.GetValue<int>(), 1, 99);
            if (obj.ContainsKey("weapons") && obj["weapons"] is JsonArray arr)
            {
                var weapons = arr.Deserialize<List<VestigiaWeapon>>(_readOpts) ?? [];
                target.Weapons = weapons.Take(8).ToList();
            }
        }

        private static VestigiaSheet DefaultSheet() => new()
        {
            Force = 0, Agilite = 0, Intelligence = 0, Instinct = 0, Presence = 0, Vitalite = 0,
            PvMax = 30, PvCurrent = 30,
            EnduranceMax = 20, EnduranceCurrent = 20,
            Resistance = 0,
            Affinity = null,
            StatPool = 7,
            Weapons = [],
        };
    }

    internal class VestigiaSheet
    {
        public int Force            { get; set; }
        public int Agilite          { get; set; }
        public int Intelligence     { get; set; }
        public int Instinct         { get; set; }
        public int Presence         { get; set; }
        public int Vitalite         { get; set; }
        public int PvMax            { get; set; }
        public int PvCurrent        { get; set; }
        public int EnduranceMax     { get; set; }
        public int EnduranceCurrent { get; set; }
        public int Resistance       { get; set; }
        public string? Affinity     { get; set; }
        public int StatPool         { get; set; } = 7;
        public List<VestigiaWeapon> Weapons { get; set; } = [];
    }

    internal class VestigiaWeapon
    {
        public string Id   { get; set; } = "";
        public string Name { get; set; } = "";
        public string Type { get; set; } = "standard";
    }
}
