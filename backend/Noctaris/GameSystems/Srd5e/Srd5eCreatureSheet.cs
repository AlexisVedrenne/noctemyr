using System.Text.Json.Nodes;
using static Noctaris.GameSystems.Srd5eJson;

namespace Noctaris.GameSystems
{
    /// <summary>Sheet of a creature of the SRD: its numbers come from its stat block.</summary>
    internal static class Srd5eCreatureSheet
    {
        /// <summary>A creature's numbers come from its stat block: AC, HP (average or rolled), initiative, PB.</summary>
        public static void NormalizeCreature(JsonObject s, int? rawCurrent)
        {
            var key = Str(s["monster"]);
            if (key == null || !Srd5eCreatures.All.TryGetValue(key, out var c))
            {
                s["monster"] = null;
                s["rollHp"] = false;
                s["hpRolled"] = 0;
                return;
            }
            s["rollHp"] = s["rollHp"] is JsonValue rv && rv.TryGetValue<bool>(out var roll) && roll;
            var rolled = Math.Clamp(Int(s["hpRolled"]) ?? 0, 0, DiceMax(c.HitDice));
            s["hpRolled"] = rolled;
            var max = rolled > 0 ? rolled : c.Hp;
            var current = rawCurrent == null ? max : Math.Clamp(rawCurrent.Value, 0, max);
            s["pvMax"] = max;
            s["pvCurrent"] = current;
            s["ac"] = c.Ac;
            s["initiative"] = c.Initiative - 2 * (Int(s["exhaustion"]) ?? 0);
            s["proficiencyBonus"] = c.Pb;
            s["deathSuccesses"] = 0;
            s["deathFailures"] = 0;
            if (current <= 0) { s["concentration"] = null; s["concentrationDc"] = 0; }
        }

        public static (int Count, int Sides, int Plus)? ParseDice(string dice)
        {
            var m = System.Text.RegularExpressions.Regex.Match(dice, @"^(\d+)d(\d+)([+-]\d+)?$");
            return m.Success ? (int.Parse(m.Groups[1].Value), int.Parse(m.Groups[2].Value), m.Groups[3].Success ? int.Parse(m.Groups[3].Value) : 0) : null;
        }

        public static int DiceMax(string dice) => ParseDice(dice) is { } d ? Math.Max(1, d.Count * d.Sides + d.Plus) : 999;
    }
}
