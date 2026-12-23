using System.Text.Json.Nodes;
using static Noctaris.GameSystems.Srd5eJson;
using static Noctaris.GameSystems.Srd5eSheetLists;
using static Noctaris.GameSystems.Srd5eTables;
using static Noctaris.GameSystems.Srd5eTraining;

namespace Noctaris.GameSystems
{
    /// <summary>A stored sheet: applies the fields of a patch, then checks them and computes what the rules derive.</summary>
    internal static class Srd5eSheet
    {
        /// <summary>Spell slots used are tracked per spell level 1..9.</summary>
        private const int SlotLevels = 9;
        private const int MaxWeapons = 20;

        public static readonly HashSet<string> IntFields =
        [
            "level", "xp", "pvCurrent", "hpTemp", "hpMaxBonus", "hitDiceSpent", "deathSuccesses", "deathFailures", "exhaustion",
            "acManual", "acBonus", "initiativeBonus", "speedBonus", "pactSlotsUsed", "concentrationDc", "hpRolled",
        ];

        public static readonly HashSet<string> StringFields = ["classKey", "speciesKey", "backgroundKey", "hpMethod", "acMode", "armorKey", "languages", "training", "notes", "speciesOption", "size", "monster"];

        public static readonly HashSet<string> BoolFields = ["inspiration", "shield", "subclass", "raging", "created", "rollHp"];

        /// <summary>Copies a field of the patch; objects (abilities, skills, currency) are merged key by key.</summary>
        public static void Apply(JsonObject sheet, string key, JsonNode? value)
        {
            if (IntFields.Contains(key)) { if (Int(value) is int i) sheet[key] = i; return; }
            if (StringFields.Contains(key)) { sheet[key] = value is JsonValue v && v.TryGetValue<string>(out var s) ? s : null; return; }
            if (BoolFields.Contains(key)) { if (value is JsonValue b && b.TryGetValue<bool>(out var flag)) sheet[key] = flag; return; }
            switch (key)
            {
                case "abilities":
                case "skills":
                case "currency":
                    var target = sheet[key] as JsonObject ?? new JsonObject();
                    if (value is JsonObject src)
                        foreach (var (k, v2) in src) if (Int(v2) is int n) target[k] = n;
                    sheet[key] = target;
                    return;
                case "saveProfs":
                case "hpRolls":
                case "spellSlotsUsed":
                case "attacks":
                case "features":
                case "weapons":
                case "masteries":
                case "feats":
                case "choices":
                case "featureUses":
                case "cantrips":
                case "prepared":
                case "spellbook":
                case "concentration":
                    sheet[key] = value?.DeepClone();
                    return;
            }
        }

        public static void Normalize(JsonObject s)
        {
            var rawCurrent = s["pvCurrent"] == null ? (int?)null : Int(s["pvCurrent"]);
            var level = Math.Clamp(Int(s["level"]) ?? 1, 1, 20);
            s["level"] = level;
            s["xp"] = Math.Max(0, Int(s["xp"]) ?? 0);

            var classKey = Known(Str(s["classKey"]), HitDie.Keys) ?? "fighter";
            s["classKey"] = classKey;
            s["speciesKey"] = Known(Str(s["speciesKey"]), Species) ?? "human";
            s["backgroundKey"] = Known(Str(s["backgroundKey"]), Backgrounds) ?? "soldier";

            var speciesKey = Str(s["speciesKey"])!;
            var backgroundKey = Str(s["backgroundKey"])!;
            var subclass = s["subclass"] is not JsonValue subv || !subv.TryGetValue<bool>(out var subb) || subb;
            s["subclass"] = subclass;
            s["created"] = s["created"] is JsonValue cv && cv.TryGetValue<bool>(out var created) && created;
            s["raging"] = classKey == "barbarian" && s["raging"] is JsonValue rv && rv.TryGetValue<bool>(out var raging) && raging;
            var option = Str(s["speciesOption"]);
            s["speciesOption"] = option != null && SpeciesOptions.TryGetValue(speciesKey, out var options) && options.Contains(option) ? option : null;
            var size = Str(s["size"]);
            s["size"] = size == "small" && SmallSpecies.Contains(speciesKey) ? "small" : MediumSpecies.Contains(speciesKey) ? "medium" : "small";

            var choices = CleanChoices(s["choices"]);
            s["choices"] = choices;
            s["featureUses"] = CleanUses(s["featureUses"]);
            var feats = CleanFeats(s["feats"]);
            s["feats"] = feats;
            var featKeys = feats.Select(f => Str(f?["key"])).Where(k => k != null).Append(BackgroundFeat[backgroundKey]).ToHashSet();

            // Stored scores; the derived numbers use them with the level 20 features.
            var abilities = s["abilities"] as JsonObject ?? new JsonObject();
            var clean = new JsonObject();
            foreach (var a in Abilities) clean[a] = Math.Clamp(Int(abilities[a]) ?? 10, 1, 30);
            s["abilities"] = clean;
            var capstone = level >= 20 ? classKey switch { "barbarian" => new[] { "str", "con" }, "monk" => new[] { "dex", "wis" }, _ => [] } : [];
            int Score(string a) => capstone.Contains(a) ? Math.Min(25, (Int(clean[a]) ?? 10) + 4) : Int(clean[a]) ?? 10;
            int M(string a) => Mod(Score(a));
            var draconic = classKey == "sorcerer" && subclass && level >= 3;

            var skills = s["skills"] as JsonObject ?? new JsonObject();
            var cleanSkills = new JsonObject();
            foreach (var k in Skills) if (Int(skills[k]) is int p && p > 0) cleanSkills[k] = Math.Min(p, 2);
            s["skills"] = cleanSkills;

            s["saveProfs"] = new JsonArray((s["saveProfs"] as JsonArray ?? []).Select(Str).Where(a => a != null && Abilities.Contains(a)).Distinct()
                .Select(a => (JsonNode)JsonValue.Create(a!)!).ToArray());

            var currency = s["currency"] as JsonObject ?? new JsonObject();
            var cleanCurrency = new JsonObject();
            foreach (var c in new[] { "cp", "sp", "ep", "gp", "pp" }) cleanCurrency[c] = Math.Max(0, Int(currency[c]) ?? 0);
            s["currency"] = cleanCurrency;

            // Hit Point maximum.
            var die = HitDie[classKey];
            var method = Str(s["hpMethod"]) == "rolled" ? "rolled" : "fixed";
            s["hpMethod"] = method;
            var rolls = (s["hpRolls"] as JsonArray ?? []).Select(n => Int(n) ?? 0).Take(19).Select(r => Math.Clamp(r, 1, die)).ToList();
            s["hpRolls"] = new JsonArray(rolls.Select(r => (JsonNode)JsonValue.Create(r)!).ToArray());
            var con = M("con");
            var max = die + con;
            for (var l = 2; l <= level; l++)
            {
                var gain = method == "rolled" && l - 2 < rolls.Count ? rolls[l - 2] : die / 2 + 1;
                max += Math.Max(1, gain + con);
            }
            if (speciesKey == "dwarf") max += level;
            // Draconic Resilience: +3 at Sorcerer level 3, +1 per later level.
            if (draconic) max += level;
            var hpMaxBonus = Math.Clamp(Int(s["hpMaxBonus"]) ?? 0, -999, 999);
            s["hpMaxBonus"] = hpMaxBonus;
            max = Math.Max(1, max + hpMaxBonus);
            s["pvMax"] = max;
            // A sheet never saved starts with full HP.
            var current = s["pvCurrent"] == null ? max : Math.Clamp(Int(s["pvCurrent"]) ?? max, 0, max);
            s["pvCurrent"] = current;
            Srd5eSpellcasting.NormalizeSpells(s, classKey, level, choices, current);
            s["hpTemp"] = Math.Clamp(Int(s["hpTemp"]) ?? 0, 0, 999);
            s["hitDiceSpent"] = Math.Clamp(Int(s["hitDiceSpent"]) ?? 0, 0, level);

            // Death Saving Throws: only at 0 HP, reset as soon as HP come back.
            s["deathSuccesses"] = current > 0 ? 0 : Math.Clamp(Int(s["deathSuccesses"]) ?? 0, 0, 3);
            s["deathFailures"] = current > 0 ? 0 : Math.Clamp(Int(s["deathFailures"]) ?? 0, 0, 3);

            var exhaustion = Math.Clamp(Int(s["exhaustion"]) ?? 0, 0, 6);
            s["exhaustion"] = exhaustion;
            s["inspiration"] = s["inspiration"] is JsonValue iv && iv.TryGetValue<bool>(out var ins) && ins;

            // Armor Class: a typed value, the armor worn, or Unarmored Defense; Shield +2 with training.
            var acMode = Str(s["acMode"]) == "manual" ? "manual" : "unarmored";
            s["acMode"] = acMode;
            var shield = s["shield"] is JsonValue sv && sv.TryGetValue<bool>(out var sh) && sh;
            s["shield"] = shield;
            var armorKey = Known(Str(s["armorKey"]), Armors.Keys);
            s["armorKey"] = armorKey;
            var acManual = Math.Clamp(Int(s["acManual"]) ?? 10, 0, 40);
            s["acManual"] = acManual;
            var acBonus = Math.Clamp(Int(s["acBonus"]) ?? 0, -10, 10);
            s["acBonus"] = acBonus;
            var dex = M("dex");
            int baseAc;
            if (acMode == "manual") baseAc = acManual;
            else if (armorKey != null)
            {
                var armor = Armors[armorKey];
                baseAc = armor.Category switch { "light" => armor.Base + dex, "medium" => armor.Base + Math.Min(2, dex), _ => armor.Base };
                if (featKeys.Contains("defense")) baseAc += 1;
            }
            else
            {
                // Without armor: the best of 10 + Dex and the Unarmored Defense of the class (or Draconic Resilience).
                baseAc = 10 + dex;
                if (classKey == "barbarian") baseAc = Math.Max(baseAc, 10 + dex + M("con"));
                else if (classKey == "monk" && !shield) baseAc = Math.Max(baseAc, 10 + dex + M("wis"));
                else if (draconic) baseAc = Math.Max(baseAc, 10 + dex + M("cha"));
            }
            var shieldAc = shield && Training[classKey].Shields ? 2 : 0;
            s["ac"] = baseAc + shieldAc + acBonus;

            // Weapons of the SRD carried, and the kinds whose mastery property is used.
            var weapons = new JsonArray();
            foreach (var item in (s["weapons"] as JsonArray ?? []).Take(MaxWeapons))
            {
                if (item is not JsonObject w || Known(Str(w["key"]), Weapons.Keys) is not string key) continue;
                weapons.Add(new JsonObject
                {
                    ["id"] = Text(w["id"], 40) ?? Guid.NewGuid().ToString("N"),
                    ["key"] = key,
                    ["magic"] = Math.Clamp(Int(w["magic"]) ?? 0, 0, 3),
                    ["qty"] = Math.Clamp(Int(w["qty"]) ?? 1, 1, 99),
                });
            }
            s["weapons"] = weapons;
            var allowed = Masteries.TryGetValue(classKey, out var counts) ? counts[level - 1] : 0;
            var masteries = (s["masteries"] as JsonArray ?? []).Select(Str)
                .Where(k => k != null && Weapons.ContainsKey(k) && WeaponProficient(classKey, k) && !(classKey == "barbarian" && Weapons[k].Ranged))
                .Distinct().Take(allowed);
            s["masteries"] = new JsonArray(masteries.Select(k => (JsonNode)JsonValue.Create(k!)!).ToArray());

            var initiativeBonus = Math.Clamp(Int(s["initiativeBonus"]) ?? 0, -20, 20);
            s["initiativeBonus"] = initiativeBonus;
            s["initiative"] = M("dex") + initiativeBonus - 2 * exhaustion + (featKeys.Contains("alert") ? ProficiencyBonus(level) : 0);
            s["proficiencyBonus"] = ProficiencyBonus(level);

            var speedBonus = Math.Clamp(Int(s["speedBonus"]) ?? 0, -120, 120);
            s["speedBonus"] = speedBonus;

            var used = (s["spellSlotsUsed"] as JsonArray ?? []).Select(n => Math.Clamp(Int(n) ?? 0, 0, 4)).Take(SlotLevels).ToList();
            while (used.Count < SlotLevels) used.Add(0);
            s["spellSlotsUsed"] = new JsonArray(used.Select(u => (JsonNode)JsonValue.Create(u)!).ToArray());
            s["pactSlotsUsed"] = Math.Clamp(Int(s["pactSlotsUsed"]) ?? 0, 0, 4);

            s["attacks"] = CleanList(s["attacks"], CleanAttack);
            s["features"] = CleanList(s["features"], CleanFeature);
            foreach (var f in new[] { "languages", "training" }) s[f] = Text(s[f], 500);
            s["notes"] = Text(s["notes"], 20000);
            Srd5eCreatureSheet.NormalizeCreature(s, rawCurrent);
        }
    }
}
