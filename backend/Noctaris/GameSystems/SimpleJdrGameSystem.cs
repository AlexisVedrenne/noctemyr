using System.Text.Json;
using System.Text.Json.Nodes;

namespace Noctaris.GameSystems
{
    public class SimpleJdrGameSystem : IGameSystem
    {
        public string Key => "simple-jdr";
        public string Label => "Simple JDR";
        public string? Description => "Système générique ultra-léger. 4 stats, 1d20, parfait pour les one-shots.";

        private static readonly JsonSerializerOptions _jsonOptions = new() { PropertyNameCaseInsensitive = true };
        private static readonly JsonSerializerOptions _jsonWriteOptions = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

        public string ComputeSheet(string? currentSheetData, string patchJson)
        {
            var sheet = string.IsNullOrEmpty(currentSheetData)
                ? DefaultSheet()
                : JsonSerializer.Deserialize<SimpleJdrSheet>(currentSheetData, _jsonOptions) ?? DefaultSheet();

            var patch = JsonSerializer.Deserialize<SimpleJdrSheet>(patchJson, _jsonOptions);
            if (patch is not null)
                ApplyPatch(sheet, patch, patchJson);

            var statSum = sheet.Force + sheet.Agilite + sheet.Esprit + sheet.Social;
            if (statSum > 6)
                throw new Exceptions.AppException($"La somme des statistiques ne peut pas dépasser 6 (actuel : {statSum}).", 400);

            // Recalcul des dérivés
            sheet.PvMax = 10 + sheet.Force;
            if (sheet.PvCurrent > sheet.PvMax) sheet.PvCurrent = sheet.PvMax;
            if (sheet.PvCurrent < 0) sheet.PvCurrent = 0;

            int agiliteEffective = sheet.Agilite + ArmorAgilityPenalty(sheet.Armor);
            sheet.Defense = 10 + agiliteEffective + ArmorDefenseBonus(sheet.Armor);

            sheet.ManaMax = sheet.MagicEnabled ? (5 + sheet.Esprit) : 0;
            if (sheet.ManaCurrent > sheet.ManaMax) sheet.ManaCurrent = sheet.ManaMax;
            if (sheet.ManaCurrent < 0) sheet.ManaCurrent = 0;

            return JsonSerializer.Serialize(sheet, _jsonWriteOptions);
        }

        public int GetDefense(string sheetData)
        {
            var sheet = JsonSerializer.Deserialize<SimpleJdrSheet>(sheetData, _jsonOptions);
            return sheet?.Defense ?? 10;
        }

        private static void ApplyPatch(SimpleJdrSheet target, SimpleJdrSheet patch, string patchJson)
        {
            var node = JsonNode.Parse(patchJson);
            if (node is not JsonObject obj) return;

            if (obj.ContainsKey("force"))           target.Force = patch.Force;
            if (obj.ContainsKey("agilite"))         target.Agilite = patch.Agilite;
            if (obj.ContainsKey("esprit"))          target.Esprit = patch.Esprit;
            if (obj.ContainsKey("social"))          target.Social = patch.Social;
            if (obj.ContainsKey("pvCurrent"))       target.PvCurrent = patch.PvCurrent;
            if (obj.ContainsKey("manaCurrent"))     target.ManaCurrent = patch.ManaCurrent;
            if (obj.ContainsKey("weapon"))          target.Weapon = patch.Weapon;
            if (obj.ContainsKey("armor"))           target.Armor = patch.Armor;
            if (obj.ContainsKey("talent"))          target.Talent = patch.Talent;
            if (obj.ContainsKey("spells"))          target.Spells = patch.Spells;
            if (obj.ContainsKey("magicEnabled"))    target.MagicEnabled = patch.MagicEnabled;
            if (obj.ContainsKey("isUnconscious"))   target.IsUnconscious = patch.IsUnconscious;
            if (obj.ContainsKey("deathSaveSuccesses")) target.DeathSaveSuccesses = patch.DeathSaveSuccesses;
            if (obj.ContainsKey("deathSaveFailures"))  target.DeathSaveFailures = patch.DeathSaveFailures;
        }

        private static SimpleJdrSheet DefaultSheet() => new()
        {
            Force = 0, Agilite = 0, Esprit = 0, Social = 0,
            PvMax = 10, PvCurrent = 10,
            ManaMax = 0, ManaCurrent = 0,
            Defense = 10,
            Weapon = null, Armor = null, Talent = null,
            Spells = [],
            MagicEnabled = false,
            IsUnconscious = false,
            DeathSaveSuccesses = 0,
            DeathSaveFailures = 0,
        };

        private static int ArmorDefenseBonus(string? armor) => armor switch
        {
            "legere"  => 1,
            "moyenne" => 2,
            "lourde"  => 3,
            _ => 0
        };

        private static int ArmorAgilityPenalty(string? armor) => armor switch
        {
            "moyenne" => -1,
            "lourde"  => -2,
            _ => 0
        };
    }

    internal class SimpleJdrSheet
    {
        public int Force { get; set; }
        public int Agilite { get; set; }
        public int Esprit { get; set; }
        public int Social { get; set; }
        public int PvMax { get; set; }
        public int PvCurrent { get; set; }
        public int ManaMax { get; set; }
        public int ManaCurrent { get; set; }
        public int Defense { get; set; }
        public string? Weapon { get; set; }
        public string? Armor { get; set; }
        public string? Talent { get; set; }
        public List<string> Spells { get; set; } = [];
        public bool MagicEnabled { get; set; }
        public bool IsUnconscious { get; set; }
        public int DeathSaveSuccesses { get; set; }
        public int DeathSaveFailures { get; set; }
    }
}
