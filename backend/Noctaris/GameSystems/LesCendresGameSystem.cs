using System.Text.Json;
using System.Text.Json.Nodes;

namespace Noctaris.GameSystems
{
    public class LesCendresGameSystem : IGameSystem
    {
        public string Key => "les-cendres";
        public string Label => "Les Cendres";
        public string? Description => "Post-apocalypse survie. 5 stats (modificateurs), résolution 2d6+mod (10+ succès / 7-9 coût / 6- complication). Ressources, Fatigue, Radiation et mutations permanentes.";

        private static readonly JsonSerializerOptions _readOpts  = new() { PropertyNameCaseInsensitive = true };
        private static readonly JsonSerializerOptions _writeOpts = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

        public string ComputeSheet(string? currentSheetData, string patchJson)
        {
            var sheet = string.IsNullOrEmpty(currentSheetData)
                ? DefaultSheet()
                : JsonSerializer.Deserialize<LesCendresSheet>(currentSheetData, _readOpts) ?? DefaultSheet();

            ApplyPatch(sheet, patchJson);

            // Invariants stats : −1 à +3
            sheet.Muscle     = Math.Clamp(sheet.Muscle,     -1, 3);
            sheet.Instinct   = Math.Clamp(sheet.Instinct,   -1, 3);
            sheet.Debrouille = Math.Clamp(sheet.Debrouille, -1, 3);
            sheet.Gueule     = Math.Clamp(sheet.Gueule,     -1, 3);
            sheet.Cran       = Math.Clamp(sheet.Cran,       -1, 3);

            // Dérivés
            sheet.PvMax    = (sheet.Muscle + 4) * 3;
            sheet.Defense  = 8 + sheet.Instinct + sheet.ArmorBonus;
            sheet.ChargeMax = (sheet.Muscle + 3) * 3;

            // Clamp ressources
            sheet.PvCurrent       = Math.Clamp(sheet.PvCurrent,       0, sheet.PvMax);
            sheet.Eau             = Math.Clamp(sheet.Eau,             0, 5);
            sheet.Nourriture      = Math.Clamp(sheet.Nourriture,      0, 5);
            sheet.Medecine        = Math.Clamp(sheet.Medecine,        0, 3);
            sheet.Fatigue         = Math.Clamp(sheet.Fatigue,         0, 10);
            sheet.Radiation       = Math.Clamp(sheet.Radiation,       0, 20);

            return JsonSerializer.Serialize(sheet, _writeOpts);
        }

        public int GetDefense(string sheetData)
        {
            var sheet = JsonSerializer.Deserialize<LesCendresSheet>(sheetData, _readOpts);
            return sheet?.Defense ?? 8;
        }

        // 1d6 + Instinct (same rule as the front adapter).
        public int InitiativeDie => 6;

        public int GetInitiativeBonus(string? sheetData)
        {
            if (string.IsNullOrWhiteSpace(sheetData)) return 0;
            return JsonSerializer.Deserialize<LesCendresSheet>(sheetData, _readOpts)?.Instinct ?? 0;
        }

        private static void ApplyPatch(LesCendresSheet target, string patchJson)
        {
            var node = JsonNode.Parse(patchJson);
            if (node is not JsonObject obj) return;

            if (obj.ContainsKey("muscle"))       target.Muscle       = obj["muscle"]!.GetValue<int>();
            if (obj.ContainsKey("instinct"))     target.Instinct     = obj["instinct"]!.GetValue<int>();
            if (obj.ContainsKey("debrouille"))   target.Debrouille   = obj["debrouille"]!.GetValue<int>();
            if (obj.ContainsKey("gueule"))       target.Gueule       = obj["gueule"]!.GetValue<int>();
            if (obj.ContainsKey("cran"))         target.Cran         = obj["cran"]!.GetValue<int>();
            if (obj.ContainsKey("pvCurrent"))    target.PvCurrent    = obj["pvCurrent"]!.GetValue<int>();
            if (obj.ContainsKey("eau"))          target.Eau          = obj["eau"]!.GetValue<int>();
            if (obj.ContainsKey("nourriture"))   target.Nourriture   = obj["nourriture"]!.GetValue<int>();
            if (obj.ContainsKey("medecine"))     target.Medecine     = obj["medecine"]!.GetValue<int>();
            if (obj.ContainsKey("fatigue"))      target.Fatigue      = obj["fatigue"]!.GetValue<int>();
            if (obj.ContainsKey("radiation"))    target.Radiation    = obj["radiation"]!.GetValue<int>();
            if (obj.ContainsKey("armorBonus"))   target.ArmorBonus   = obj["armorBonus"]!.GetValue<int>();
            if (obj.ContainsKey("statPool"))     target.StatPool     = Math.Clamp(obj["statPool"]!.GetValue<int>(), 1, 99);
            if (obj.ContainsKey("notes"))        target.Notes        = obj["notes"]?.GetValue<string>() ?? "";

            if (obj.ContainsKey("mutations") && obj["mutations"] is JsonArray mutArr)
                target.Mutations = mutArr.Deserialize<List<string>>(_readOpts) ?? [];

            if (obj.ContainsKey("techniques") && obj["techniques"] is JsonArray techArr)
                target.Techniques = techArr.Deserialize<List<string>>(_readOpts) ?? [];

            if (obj.ContainsKey("weapons") && obj["weapons"] is JsonArray wpnArr)
                target.Weapons = (wpnArr.Deserialize<List<LesCendresWeapon>>(_readOpts) ?? []).Take(6).ToList();

            if (obj.ContainsKey("ingredients") && obj["ingredients"] is JsonObject ingObj)
            {
                if (ingObj.ContainsKey("ferraille"))   target.Ingredients.Ferraille   = ingObj["ferraille"]!.GetValue<int>();
                if (ingObj.ContainsKey("tissu"))       target.Ingredients.Tissu       = ingObj["tissu"]!.GetValue<int>();
                if (ingObj.ContainsKey("chimique"))    target.Ingredients.Chimique    = ingObj["chimique"]!.GetValue<int>();
                if (ingObj.ContainsKey("electronique"))target.Ingredients.Electronique= ingObj["electronique"]!.GetValue<int>();
            }
        }

        private static LesCendresSheet DefaultSheet() => new()
        {
            Muscle = 0, Instinct = 0, Debrouille = 0, Gueule = 0, Cran = 0,
            PvMax = 12, PvCurrent = 12,
            Defense = 8, ChargeMax = 9,
            Eau = 3, Nourriture = 3, Medecine = 1,
            Fatigue = 0, Radiation = 0,
            ArmorBonus = 0,
            StatPool = 5,
            Mutations = [],
            Techniques = [],
            Weapons = [],
            Ingredients = new LesCendresIngredients(),
            Notes = "",
        };
    }

    internal class LesCendresSheet
    {
        // Stats (modificateurs −1 à +3)
        public int Muscle       { get; set; }
        public int Instinct     { get; set; }
        public int Debrouille   { get; set; }
        public int Gueule       { get; set; }
        public int Cran         { get; set; }

        // Dérivés (calculés par ComputeSheet)
        public int PvMax        { get; set; }
        public int PvCurrent    { get; set; }
        public int Defense      { get; set; }
        public int ChargeMax    { get; set; }
        public int ArmorBonus   { get; set; }

        // Ressources de survie
        public int Eau          { get; set; }
        public int Nourriture   { get; set; }
        public int Medecine     { get; set; }

        // Jauges
        public int Fatigue      { get; set; }
        public int Radiation    { get; set; }

        // Ingrédients crafting
        public LesCendresIngredients Ingredients { get; set; } = new();

        // Armes (max 6)
        public List<LesCendresWeapon> Weapons { get; set; } = [];

        // Mutations acquises (strings clés, ex: "peau-squameuse")
        public List<string> Mutations  { get; set; } = [];

        // Techniques acquises (strings clés, ex: "sens-des-rodeurs")
        public List<string> Techniques { get; set; } = [];

        // Meta
        public int    StatPool  { get; set; } = 5;
        public string Notes     { get; set; } = "";
    }

    internal class LesCendresIngredients
    {
        public int Ferraille    { get; set; }
        public int Tissu        { get; set; }
        public int Chimique     { get; set; }
        public int Electronique { get; set; }
    }

    internal class LesCendresWeapon
    {
        public string Id        { get; set; } = "";
        public string Name      { get; set; } = "";
        public string Type      { get; set; } = "melee";   // melee | ranged | explosive
        public string Damage    { get; set; } = "1d6";
        public int    Ammo      { get; set; }
        public int    AmmoMax   { get; set; }
    }
}
