using System.Text.Json.Nodes;
using static Noctaris.GameSystems.Srd5eJson;
using static Noctaris.GameSystems.Srd5eTables;

namespace Noctaris.GameSystems
{
    /// <summary>What the class and its choices train the character with.</summary>
    internal static class Srd5eTraining
    {
        /// <summary>Armor categories the character is trained with: the class's, + Protector (Heavy), Warden (Medium).</summary>
        public static List<string> ArmorTraining(string? classKey, JsonObject? choices)
        {
            var list = classKey != null && Training.TryGetValue(classKey, out var t) ? t.Armor.ToList() : [];
            if (classKey == "cleric" && Picked(choices, "cleric.divineOrder").Contains("protector")) list.Add("heavy");
            if (classKey == "druid" && Picked(choices, "druid.primalOrder").Contains("warden")) list.Add("medium");
            return list;
        }

        /// <summary>Options picked for a feature (a repeated one is stored as "key@level").</summary>
        public static List<string> Picked(JsonObject? choices, string key) =>
            choices == null ? [] : choices.Where(kv => kv.Key == key || kv.Key.StartsWith(key + "@"))
                .SelectMany(kv => (kv.Value as JsonArray ?? []).Select(Str).Where(x => x != null).Select(x => x!)).ToList();

        public static bool ArmorUntrained(string? classKey, string? armorKey, JsonObject? choices) =>
            armorKey != null && Armors.TryGetValue(armorKey, out var armor) && !ArmorTraining(classKey, choices).Contains(armor.Category);

        public static bool WeaponProficient(string classKey, string weaponKey)
        {
            var w = Weapons[weaponKey];
            if (!w.Martial) return true;
            return Training[classKey].Martial switch
            {
                "all" => true,
                "light" => w.Light,
                "finesseOrLight" => w.Finesse || w.Light,
                _ => false,
            };
        }
    }
}
