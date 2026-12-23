using System.Text.Json.Nodes;
using static Noctaris.GameSystems.Srd5eJson;
using static Noctaris.GameSystems.Srd5eTables;
using static Noctaris.GameSystems.Srd5eTraining;

namespace Noctaris.GameSystems
{
    /// <summary>Spells of a sheet, by the class table (front mirror: game-systems/srd5e/spellcasting.ts).</summary>
    internal static class Srd5eSpellcasting
    {
        /// <summary>Highest spell level the class has slots for: full caster, Paladin / Ranger, Pact Magic (level 5 at most).</summary>
        public static int MaxSpellLevel(string classKey, int level) => classKey switch
        {
            _ when FullCasters.Contains(classKey) => Math.Min(9, (level + 1) / 2),
            "paladin" or "ranger" => Math.Min(5, (level + 3) / 4),
            "warlock" => Math.Min(5, (level + 1) / 2),
            _ => 0,
        };

        public static int ConcentrationDc(int damage) => Math.Min(30, Math.Max(10, damage / 2));

        /// <summary>Cantrips, prepared spells and spellbook trimmed to the class's lists and table; Concentration checked.</summary>
        public static void NormalizeSpells(JsonObject s, string classKey, int level, JsonObject choices, int pvCurrent)
        {
            string[] lists = classKey == "bard" && level >= 10 ? ["bard", "cleric", "druid", "wizard"] : [classKey];
            var max = MaxSpellLevel(classKey, level);
            List<string> Keys(JsonNode? n) => (n as JsonArray ?? []).Select(Str).Where(k => k != null && Srd5eSpells.All.ContainsKey(k)).Select(k => k!).Distinct().ToList();
            JsonArray ToArray(IEnumerable<string> keys) => new(keys.Select(k => (JsonNode)JsonValue.Create(k)!).ToArray());

            var book = classKey == "wizard"
                ? Keys(s["spellbook"]).Where(k => Srd5eSpells.All[k].Level is >= 1 && Srd5eSpells.All[k].Level <= max && Srd5eSpells.OnList(k, ["wizard"])).Take(200).ToList()
                : [];
            s["spellbook"] = ToArray(book);
            var extraCantrip = (classKey == "cleric" && Picked(choices, "cleric.divineOrder").Contains("thaumaturge"))
                || (classKey == "druid" && Picked(choices, "druid.primalOrder").Contains("magician")) ? 1 : 0;
            var cantripCap = (CantripsKnown.TryGetValue(classKey, out var ct) ? ct[level - 1] : 0) + (CantripsKnown.ContainsKey(classKey) ? extraCantrip : 0);
            s["cantrips"] = ToArray(Keys(s["cantrips"]).Where(k => Srd5eSpells.All[k].Level == 0 && Srd5eSpells.OnList(k, [classKey])).Take(cantripCap));
            var preparedCap = PreparedSpells.TryGetValue(classKey, out var pt) ? pt[level - 1] : 0;
            s["prepared"] = ToArray(Keys(s["prepared"]).Where(k => Srd5eSpells.All[k].Level >= 1 && Srd5eSpells.All[k].Level <= max
                && Srd5eSpells.OnList(k, lists) && (classKey != "wizard" || book.Contains(k))).Take(preparedCap));

            var conc = s["concentration"] as JsonObject;
            var concKey = Str(conc?["key"]);
            if (pvCurrent > 0 && concKey != null && Srd5eSpells.All.TryGetValue(concKey, out var spell))
            {
                s["concentration"] = new JsonObject { ["key"] = concKey, ["level"] = Math.Clamp(Int(conc!["level"]) ?? spell.Level, spell.Level, 9) };
                s["concentrationDc"] = Math.Clamp(Int(s["concentrationDc"]) ?? 0, 0, 30);
            }
            else
            {
                s["concentration"] = null;
                s["concentrationDc"] = 0;
            }
        }
    }
}
