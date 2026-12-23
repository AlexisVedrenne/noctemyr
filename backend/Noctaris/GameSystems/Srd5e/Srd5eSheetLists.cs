using System.Text.Json.Nodes;
using static Noctaris.GameSystems.Srd5eJson;
using static Noctaris.GameSystems.Srd5eTables;

namespace Noctaris.GameSystems
{
    /// <summary>Lists stored on a sheet, checked entry by entry: known keys, bounded sizes and numbers.</summary>
    internal static class Srd5eSheetLists
    {
        private const int MaxList = 60;

        /// <summary>Choices of features: key (≤ 60) → options (≤ 12, ≤ 40 characters each), ≤ 80 keys.</summary>
        public static JsonObject CleanChoices(JsonNode? node)
        {
            var clean = new JsonObject();
            if (node is not JsonObject o) return clean;
            foreach (var (k, v) in o.Take(80))
            {
                if (k.Length > 60 || v is not JsonArray list) continue;
                clean[k] = new JsonArray(list.Select(Str).Where(x => !string.IsNullOrEmpty(x) && x.Length <= 40).Take(12)
                    .Select(x => (JsonNode)JsonValue.Create(x!)!).ToArray());
            }
            return clean;
        }

        /// <summary>Uses spent of the features: key (≤ 60) → 1..999, ≤ 80 keys (0 = not stored).</summary>
        public static JsonObject CleanUses(JsonNode? node)
        {
            var clean = new JsonObject();
            if (node is not JsonObject o) return clean;
            foreach (var (k, v) in o.Take(80))
                if (k.Length <= 60 && Int(v) is int n && n > 0) clean[k] = Math.Min(999, n);
            return clean;
        }

        /// <summary>Feats taken: a known key, its source, the level, the Ability Score Increases it gave (≤ 2).</summary>
        public static JsonArray CleanFeats(JsonNode? node)
        {
            var list = new JsonArray();
            foreach (var item in (node as JsonArray ?? []).Take(30))
            {
                if (item is not JsonObject f || Known(Str(f["key"]), Feats) is not string key) continue;
                var source = Known(Str(f["source"]), FeatSources) ?? "asi";
                list.Add(new JsonObject
                {
                    ["id"] = Text(f["id"], 40) ?? Guid.NewGuid().ToString("N"),
                    ["key"] = key,
                    ["source"] = source,
                    ["level"] = Math.Clamp(Int(f["level"]) ?? 1, 1, 20),
                    ["abilities"] = new JsonArray((f["abilities"] as JsonArray ?? []).Select(Str).Where(a => a != null && Abilities.Contains(a)).Take(2)
                        .Select(a => (JsonNode)JsonValue.Create(a!)!).ToArray()),
                });
            }
            return list;
        }

        public static JsonArray CleanList(JsonNode? node, Func<JsonObject, JsonObject?> clean)
        {
            var list = new JsonArray();
            foreach (var item in (node as JsonArray ?? []).Take(MaxList))
                if (item is JsonObject o && clean(o) is JsonObject c) list.Add(c);
            return list;
        }

        public static JsonObject? CleanAttack(JsonObject a)
        {
            var name = Text(a["name"], 80);
            if (string.IsNullOrWhiteSpace(name)) return null;
            var ability = Str(a["ability"]);
            return new JsonObject
            {
                ["id"] = Text(a["id"], 40) ?? Guid.NewGuid().ToString("N"),
                ["name"] = name.Trim(),
                ["ability"] = ability == "spell" || (ability != null && Abilities.Contains(ability)) ? ability : "str",
                ["proficient"] = a["proficient"] is JsonValue p && p.TryGetValue<bool>(out var pr) ? pr : true,
                ["bonus"] = Math.Clamp(Int(a["bonus"]) ?? 0, -20, 20),
                ["damage"] = Text(a["damage"], 40) ?? "",
                ["damageType"] = Text(a["damageType"], 40) ?? "",
                ["addModifier"] = a["addModifier"] is JsonValue m && m.TryGetValue<bool>(out var add) ? add : true,
            };
        }

        public static JsonObject? CleanFeature(JsonObject f)
        {
            var name = Text(f["name"], 80);
            if (string.IsNullOrWhiteSpace(name)) return null;
            var usesMax = Math.Clamp(Int(f["usesMax"]) ?? 0, 0, 99);
            var recharge = Str(f["recharge"]);
            return new JsonObject
            {
                ["id"] = Text(f["id"], 40) ?? Guid.NewGuid().ToString("N"),
                ["name"] = name.Trim(),
                ["text"] = Text(f["text"], 4000) ?? "",
                ["usesMax"] = usesMax,
                ["used"] = Math.Clamp(Int(f["used"]) ?? 0, 0, usesMax),
                ["recharge"] = recharge == "short" || recharge == "long" ? recharge : null,
            };
        }
    }
}
