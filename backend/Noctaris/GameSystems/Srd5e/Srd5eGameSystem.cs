using System.Text.Json;
using System.Text.Json.Nodes;
using static Noctaris.GameSystems.Srd5eJson;
using static Noctaris.GameSystems.Srd5eTraining;

namespace Noctaris.GameSystems
{
    /// <summary>
    /// Fifth edition rules of the System Reference Document 5.2.1 (CC-BY-4.0, Wizards of the Coast;
    /// attribution in NOTICE.md and the system's rules). The sheet stores keys and choices; this class
    /// computes what the rules derive from them. Front mirror: game-systems/srd5e/rules.ts.
    ///
    /// Rules applied (SRD 5.2.1 page in brackets):
    /// - ability modifier = floor((score - 10) / 2), scores 1..30 (Playing the Game, 5-6);
    /// - Proficiency Bonus = 2 + floor((level - 1) / 4) (Character Advancement);
    /// - Hit Point maximum: level 1 = top of the Hit Point Die + Con modifier, every later level = the
    ///   fixed value (die / 2 + 1) or the rolled value, + Con modifier, at least 1 per level; Dwarven
    ///   Toughness +1 per level; a Con change applies to every level (Character Creation);
    /// - Unarmored Defense: Barbarian 10 + Dex + Con (Shield allowed), Monk 10 + Dex + Wis (no Shield);
    ///   otherwise 10 + Dex; a Shield gives +2 (Barbarian, Monk, Equipment);
    /// - armor worn: Light base + Dex, Medium base + Dex (max 2), Heavy base; a Shield gives its +2 only
    ///   with Shield training; armor without training = Disadvantage on Strength / Dexterity D20 Tests,
    ///   so on initiative too (Equipment, "Armor"; Rules Glossary, "Armor Training");
    /// - Weapon Mastery: kinds of weapons the class is proficient with, as many as its level allows
    ///   (Barbarian: Melee weapons only; Barbarian, Fighter, Paladin, Ranger, Rogue features);
    /// - Exhaustion: every D20 Test (initiative included) -2 per level, Speed -5 ft per level, dead at 6;
    /// - features and feats that change a stored number (lot 7c): Primal Champion (Barbarian 20, Str and Con +4)
    ///   and Body and Mind (Monk 20, Dex and Wis +4), to 25; Draconic Resilience (Sorcerer 3, SRD subclass:
    ///   HP max + level, unarmored AC 10 + Dex + Cha); Defense feat (+1 AC in armor); Alert (initiative +
    ///   Proficiency Bonus, the Criminal's feat); Divine Order: Protector (Heavy armor) and Primal Order: Warden
    ///   (Medium armor); Advantage on initiative: Feral Instinct (Barbarian 7), Remarkable Athlete (Fighter 3,
    ///   SRD subclass); without armor the best of 10 + Dex and the Unarmored Defense;
    /// - damage: Temporary Hit Points are lost first; damage at 0 HP = one Death Saving Throw failure;
    ///   regaining any HP resets the Death Saving Throws (Rules Glossary);
    /// - spells (lot 7d): cantrips and prepared spells from the class's list (Bard 10, Magical Secrets: Cleric, Druid,
    ///   Wizard lists too), as many as the class table allows (Thaumaturge / Magician: one more cantrip), level 1+
    ///   spells of a level the class has slots for; a Wizard prepares from the spellbook (Wizard spells only);
    ///   Concentration: damage asks a Constitution save, DC 10 or half the damage (at most 30); lost at 0 HP;
    /// - creatures (lot 7e): a sheet with a creature key takes its Armor Class, Hit Points (average, or the dice
    ///   rolled when its token is placed), initiative and Proficiency Bonus from the stat block; no Death Saving Throws.
    /// </summary>
    public class Srd5eGameSystem : IGameSystem
    {
        public string Key => "srd5e";
        public string Label => "5E (SRD 5.2.1)";

        private static readonly JsonSerializerOptions Write = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

        public string ComputeSheet(string? currentSheetData, string patchJson)
        {
            var sheet = Parse(currentSheetData);
            if (JsonNode.Parse(patchJson) is JsonObject patch)
            {
                foreach (var (key, value) in patch) Srd5eSheet.Apply(sheet, key, value);
            }
            Srd5eSheet.Normalize(sheet);
            return sheet.ToJsonString(Write);
        }

        public string DefaultSheet() => ComputeSheet(null, "{}");

        public int GetDefense(string sheetData) => Int(Parse(sheetData)["ac"]) ?? 10;

        public int GetInitiativeBonus(string? sheetData) => Int(Parse(sheetData)["initiative"]) ?? 0;

        /// <summary>
        /// Initiative is a Dexterity check: Disadvantage in an armor without training; Advantage with Feral Instinct
        /// (Barbarian 7) or Remarkable Athlete (Fighter 3, SRD subclass); both = a normal roll.
        /// </summary>
        public int InitiativeEdge(string? sheetData)
        {
            var sheet = Parse(sheetData);
            var classKey = Str(sheet["classKey"]);
            var level = Math.Clamp(Int(sheet["level"]) ?? 1, 1, 20);
            var subclass = sheet["subclass"] is not JsonValue sc || !sc.TryGetValue<bool>(out var b) || b;
            var dis = ArmorUntrained(classKey, Str(sheet["armorKey"]), sheet["choices"] as JsonObject);
            var adv = (classKey == "barbarian" && level >= 7) || (classKey == "fighter" && subclass && level >= 3);
            return adv == dis ? 0 : adv ? 1 : -1;
        }

        /// <summary>Damage: Temporary Hit Points first, a failure when already at 0; healing: up to the maximum.</summary>
        public string? HpChangePatch(string? sheetData, int amount, bool heal)
        {
            var sheet = Parse(sheetData);
            var current = Int(sheet["pvCurrent"]) ?? 0;
            var max = Int(sheet["pvMax"]) ?? 1;
            var temp = Int(sheet["hpTemp"]) ?? 0;
            var patch = new JsonObject();
            amount = Math.Max(0, amount);
            if (heal)
            {
                patch["pvCurrent"] = Math.Min(max, current + amount);
                return patch.ToJsonString();
            }
            var absorbed = Math.Min(temp, amount);
            patch["hpTemp"] = temp - absorbed;
            var rest = amount - absorbed;
            var creature = Str(sheet["monster"]) is string mk && Srd5eCreatures.All.ContainsKey(mk);
            if (creature) { /* A creature at 0 HP dies or is knocked out (no Death Saving Throws). */ }
            else if (rest > 0 && current == 0)
            {
                // Damage at 0 HP: a Death Saving Throw failure; damage of at least the maximum: dead.
                patch["deathFailures"] = rest >= max ? 3 : Math.Min(3, (Int(sheet["deathFailures"]) ?? 0) + 1);
            }
            else if (rest > 0 && rest - current >= max)
            {
                // Instant death: the damage left after dropping to 0 equals or exceeds the maximum.
                patch["deathFailures"] = 3;
            }
            patch["pvCurrent"] = Math.Max(0, current - rest);
            // Concentration: a Constitution save after damage (the highest DC pending), lost at 0 HP.
            if (sheet["concentration"] is JsonObject && amount > 0)
            {
                if (current - rest <= 0) { patch["concentration"] = null; patch["concentrationDc"] = 0; }
                else patch["concentrationDc"] = Math.Max(Int(sheet["concentrationDc"]) ?? 0, Srd5eSpellcasting.ConcentrationDc(amount));
            }
            return patch.ToJsonString();
        }

        /// <summary>A new token of a creature whose HP are rolled: its own HP from the dice of the stat block.</summary>
        public string? NewTokenSheet(string? sheetData)
        {
            var sheet = Parse(sheetData);
            if (Str(sheet["monster"]) is not string key || !Srd5eCreatures.All.TryGetValue(key, out var c)) return sheetData;
            if (!(sheet["rollHp"] is JsonValue rv && rv.TryGetValue<bool>(out var roll) && roll) || Srd5eCreatureSheet.ParseDice(c.HitDice) is not { } d) return sheetData;
            var total = d.Plus;
            for (var i = 0; i < d.Count; i++) total += Random.Shared.Next(1, d.Sides + 1);
            total = Math.Max(1, total);
            return ComputeSheet(sheetData, new JsonObject { ["hpRolled"] = total, ["pvCurrent"] = total }.ToJsonString());
        }
    }
}
