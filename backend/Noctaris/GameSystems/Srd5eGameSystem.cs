using System.Text.Json;
using System.Text.Json.Nodes;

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

        public static readonly string[] Abilities = ["str", "dex", "con", "int", "wis", "cha"];

        public static readonly string[] Skills =
        [
            "acrobatics", "animalHandling", "arcana", "athletics", "deception", "history", "insight", "intimidation", "investigation",
            "medicine", "nature", "perception", "performance", "persuasion", "religion", "sleightOfHand", "stealth", "survival",
        ];

        /// <summary>Hit Point Die of each class (Core traits tables).</summary>
        public static readonly Dictionary<string, int> HitDie = new()
        {
            ["barbarian"] = 12, ["bard"] = 8, ["cleric"] = 8, ["druid"] = 8, ["fighter"] = 10, ["monk"] = 8,
            ["paladin"] = 10, ["ranger"] = 10, ["rogue"] = 8, ["sorcerer"] = 6, ["warlock"] = 8, ["wizard"] = 6,
        };

        /// <summary>Armor training (Core traits tables): categories, and Shields.</summary>
        public static readonly Dictionary<string, (string[] Armor, bool Shields, string? Martial)> Training = new()
        {
            ["barbarian"] = (["light", "medium"], true, "all"), ["bard"] = (["light"], false, null),
            ["cleric"] = (["light", "medium"], true, null), ["druid"] = (["light"], true, null),
            ["fighter"] = (["light", "medium", "heavy"], true, "all"), ["monk"] = ([], false, "light"),
            ["paladin"] = (["light", "medium", "heavy"], true, "all"), ["ranger"] = (["light", "medium"], true, "all"),
            ["rogue"] = (["light"], false, "finesseOrLight"), ["sorcerer"] = ([], false, null),
            ["warlock"] = (["light"], false, null), ["wizard"] = ([], false, null),
        };

        /// <summary>Weapon Mastery column (kinds of weapons by class level 1..20).</summary>
        public static readonly Dictionary<string, int[]> Masteries = new()
        {
            ["barbarian"] = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
            ["fighter"] = [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6],
            ["paladin"] = Enumerable.Repeat(2, 20).ToArray(),
            ["ranger"] = Enumerable.Repeat(2, 20).ToArray(),
            ["rogue"] = Enumerable.Repeat(2, 20).ToArray(),
        };

        /// <summary>The 12 armors (Equipment, "Armor" table): category and base AC. Shield: +2.</summary>
        public static readonly Dictionary<string, (string Category, int Base)> Armors = new()
        {
            ["padded"] = ("light", 11), ["leather"] = ("light", 11), ["studdedLeather"] = ("light", 12),
            ["hide"] = ("medium", 12), ["chainShirt"] = ("medium", 13), ["scaleMail"] = ("medium", 14),
            ["breastplate"] = ("medium", 14), ["halfPlate"] = ("medium", 15),
            ["ringMail"] = ("heavy", 14), ["chainMail"] = ("heavy", 16), ["splint"] = ("heavy", 17), ["plate"] = ("heavy", 18),
        };

        /// <summary>The 38 weapons (Equipment, "Weapons" table): Martial, Ranged, Light / Finesse.</summary>
        public static readonly Dictionary<string, (bool Martial, bool Ranged, bool Light, bool Finesse)> Weapons = new()
        {
            ["club"] = (false, false, true, false), ["dagger"] = (false, false, true, true), ["greatclub"] = (false, false, false, false),
            ["handaxe"] = (false, false, true, false), ["javelin"] = (false, false, false, false), ["lightHammer"] = (false, false, true, false),
            ["mace"] = (false, false, false, false), ["quarterstaff"] = (false, false, false, false), ["sickle"] = (false, false, true, false),
            ["spear"] = (false, false, false, false),
            ["dart"] = (false, true, false, true), ["lightCrossbow"] = (false, true, false, false), ["shortbow"] = (false, true, false, false),
            ["sling"] = (false, true, false, false),
            ["battleaxe"] = (true, false, false, false), ["flail"] = (true, false, false, false), ["glaive"] = (true, false, false, false),
            ["greataxe"] = (true, false, false, false), ["greatsword"] = (true, false, false, false), ["halberd"] = (true, false, false, false),
            ["lance"] = (true, false, false, false), ["longsword"] = (true, false, false, false), ["maul"] = (true, false, false, false),
            ["morningstar"] = (true, false, false, false), ["pike"] = (true, false, false, false), ["rapier"] = (true, false, false, true),
            ["scimitar"] = (true, false, true, true), ["shortsword"] = (true, false, true, true), ["trident"] = (true, false, false, false),
            ["warhammer"] = (true, false, false, false), ["warPick"] = (true, false, false, false), ["whip"] = (true, false, false, true),
            ["blowgun"] = (true, true, false, false), ["handCrossbow"] = (true, true, true, false), ["heavyCrossbow"] = (true, true, false, false),
            ["longbow"] = (true, true, false, false), ["musket"] = (true, true, false, false), ["pistol"] = (true, true, false, false),
        };
        private const int MaxWeapons = 20;

        public static readonly string[] Species = ["dragonborn", "dwarf", "elf", "gnome", "goliath", "halfling", "human", "orc", "tiefling"];
        public static readonly string[] Backgrounds = ["acolyte", "criminal", "sage", "soldier"];

        /// <summary>The feat of each background (Character Origins).</summary>
        public static readonly Dictionary<string, string> BackgroundFeat = new()
        {
            ["acolyte"] = "magicInitiate", ["criminal"] = "alert", ["sage"] = "magicInitiate", ["soldier"] = "savageAttacker",
        };

        /// <summary>The 17 feats of the SRD 5.2.1 (Feats, "Feat Descriptions").</summary>
        public static readonly string[] Feats =
        [
            "alert", "magicInitiate", "savageAttacker", "skilled", "abilityScoreImprovement", "grappler",
            "archery", "defense", "greatWeaponFighting", "twoWeaponFighting",
            "boonOfCombatProwess", "boonOfDimensionalTravel", "boonOfFate", "boonOfIrresistibleOffense",
            "boonOfSpellRecall", "boonOfTheNightSpirit", "boonOfTruesight",
        ];
        private static readonly string[] FeatSources = ["asi", "epic", "species", "class"];

        /// <summary>Option of each species that has one: dragon, lineage, giant ancestry, legacy.</summary>
        public static readonly Dictionary<string, string[]> SpeciesOptions = new()
        {
            ["dragonborn"] = ["black", "blue", "brass", "bronze", "copper", "gold", "green", "red", "silver", "white"],
            ["elf"] = ["drow", "highElf", "woodElf"],
            ["gnome"] = ["forest", "rock"],
            ["goliath"] = ["cloud", "fire", "frost", "hill", "stone", "storm"],
            ["tiefling"] = ["abyssal", "chthonic", "infernal"],
        };
        /// <summary>Species that may be Small (Gnome, Halfling) or choose (Human, Tiefling).</summary>
        private static readonly string[] SmallSpecies = ["gnome", "halfling", "human", "tiefling"];
        private static readonly string[] MediumSpecies = ["dragonborn", "dwarf", "elf", "goliath", "human", "orc", "tiefling"];

        /// <summary>Spell slots used are tracked per spell level 1..9.</summary>
        private const int SlotLevels = 9;
        private const int MaxList = 60;

        private static readonly JsonSerializerOptions Write = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

        public static int Mod(int score) => (int)Math.Floor((score - 10) / 2.0);
        public static int ProficiencyBonus(int level) => 2 + (Math.Clamp(level, 1, 20) - 1) / 4;

        public string ComputeSheet(string? currentSheetData, string patchJson)
        {
            var sheet = Parse(currentSheetData);
            if (JsonNode.Parse(patchJson) is JsonObject patch)
            {
                foreach (var (key, value) in patch) Apply(sheet, key, value);
            }
            Normalize(sheet);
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

        /// <summary>Armor categories the character is trained with: the class's, + Protector (Heavy), Warden (Medium).</summary>
        private static List<string> ArmorTraining(string? classKey, JsonObject? choices)
        {
            var list = classKey != null && Training.TryGetValue(classKey, out var t) ? t.Armor.ToList() : [];
            if (classKey == "cleric" && Picked(choices, "cleric.divineOrder").Contains("protector")) list.Add("heavy");
            if (classKey == "druid" && Picked(choices, "druid.primalOrder").Contains("warden")) list.Add("medium");
            return list;
        }

        /// <summary>Options picked for a feature (a repeated one is stored as "key@level").</summary>
        private static List<string> Picked(JsonObject? choices, string key) =>
            choices == null ? [] : choices.Where(kv => kv.Key == key || kv.Key.StartsWith(key + "@"))
                .SelectMany(kv => (kv.Value as JsonArray ?? []).Select(Str).Where(x => x != null).Select(x => x!)).ToList();

        private static bool ArmorUntrained(string? classKey, string? armorKey, JsonObject? choices) =>
            armorKey != null && Armors.TryGetValue(armorKey, out var armor) && !ArmorTraining(classKey, choices).Contains(armor.Category);

        private static bool WeaponProficient(string classKey, string weaponKey)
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
                else patch["concentrationDc"] = Math.Max(Int(sheet["concentrationDc"]) ?? 0, ConcentrationDc(amount));
            }
            return patch.ToJsonString();
        }

        // ── Sheet ────────────────────────────────────────────────────────────

        private static JsonObject Parse(string? json)
        {
            JsonObject sheet;
            try { sheet = string.IsNullOrWhiteSpace(json) ? new JsonObject() : JsonNode.Parse(json) as JsonObject ?? new JsonObject(); }
            catch (JsonException) { sheet = new JsonObject(); }
            return sheet;
        }

        private static readonly HashSet<string> IntFields =
        [
            "level", "xp", "pvCurrent", "hpTemp", "hpMaxBonus", "hitDiceSpent", "deathSuccesses", "deathFailures", "exhaustion",
            "acManual", "acBonus", "initiativeBonus", "speedBonus", "pactSlotsUsed", "concentrationDc", "hpRolled",
        ];
        private static readonly HashSet<string> StringFields = ["classKey", "speciesKey", "backgroundKey", "hpMethod", "acMode", "armorKey", "languages", "training", "notes", "speciesOption", "size", "monster"];
        private static readonly HashSet<string> BoolFields = ["inspiration", "shield", "subclass", "raging", "created", "rollHp"];

        /// <summary>Copies a field of the patch; objects (abilities, skills, currency) are merged key by key.</summary>
        private static void Apply(JsonObject sheet, string key, JsonNode? value)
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

        private static void Normalize(JsonObject s)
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
            NormalizeSpells(s, classKey, level, choices, current);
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
            NormalizeCreature(s, rawCurrent);
        }

        // ── Creatures (lot 7e) ───────────────────────────────────────────────

        /// <summary>A creature's numbers come from its stat block: AC, HP (average or rolled), initiative, PB.</summary>
        private static void NormalizeCreature(JsonObject s, int? rawCurrent)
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

        private static (int Count, int Sides, int Plus)? ParseDice(string dice)
        {
            var m = System.Text.RegularExpressions.Regex.Match(dice, @"^(\d+)d(\d+)([+-]\d+)?$");
            return m.Success ? (int.Parse(m.Groups[1].Value), int.Parse(m.Groups[2].Value), m.Groups[3].Success ? int.Parse(m.Groups[3].Value) : 0) : null;
        }
        private static int DiceMax(string dice) => ParseDice(dice) is { } d ? Math.Max(1, d.Count * d.Sides + d.Plus) : 999;

        /// <summary>A new token of a creature whose HP are rolled: its own HP from the dice of the stat block.</summary>
        public string? NewTokenSheet(string? sheetData)
        {
            var sheet = Parse(sheetData);
            if (Str(sheet["monster"]) is not string key || !Srd5eCreatures.All.TryGetValue(key, out var c)) return sheetData;
            if (!(sheet["rollHp"] is JsonValue rv && rv.TryGetValue<bool>(out var roll) && roll) || ParseDice(c.HitDice) is not { } d) return sheetData;
            var total = d.Plus;
            for (var i = 0; i < d.Count; i++) total += Random.Shared.Next(1, d.Sides + 1);
            total = Math.Max(1, total);
            return ComputeSheet(sheetData, new JsonObject { ["hpRolled"] = total, ["pvCurrent"] = total }.ToJsonString());
        }

        // ── Spells (lot 7d) ──────────────────────────────────────────────────

        private static int[] Table(string t) => t.Split(' ').Select(int.Parse).ToArray();
        /// <summary>Cantrips and Prepared Spells columns of the class tables (front: spellcasting.ts).</summary>
        public static readonly Dictionary<string, int[]> CantripsKnown = new()
        {
            ["bard"] = Table("2 2 2 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4"),
            ["cleric"] = Table("3 3 3 4 4 4 4 4 4 5 5 5 5 5 5 5 5 5 5 5"),
            ["druid"] = Table("2 2 2 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4"),
            ["sorcerer"] = Table("4 4 4 5 5 5 5 5 5 6 6 6 6 6 6 6 6 6 6 6"),
            ["warlock"] = Table("2 2 2 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4"),
            ["wizard"] = Table("3 3 3 4 4 4 4 4 4 5 5 5 5 5 5 5 5 5 5 5"),
        };
        public static readonly Dictionary<string, int[]> PreparedSpells = new()
        {
            ["bard"] = Table("4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22"),
            ["cleric"] = Table("4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22"),
            ["druid"] = Table("4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22"),
            ["paladin"] = Table("2 3 4 5 6 6 7 7 9 9 10 10 11 11 12 12 14 14 15 15"),
            ["ranger"] = Table("2 3 4 5 6 6 7 7 9 9 10 10 11 11 12 12 14 14 15 15"),
            ["sorcerer"] = Table("2 4 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22"),
            ["warlock"] = Table("2 3 4 5 6 7 8 9 10 10 11 11 12 12 13 13 14 14 15 15"),
            ["wizard"] = Table("4 5 6 7 9 10 11 12 14 15 16 16 17 18 19 21 22 23 24 25"),
        };
        private static readonly string[] FullCasters = ["bard", "cleric", "druid", "sorcerer", "wizard"];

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
        private static void NormalizeSpells(JsonObject s, string classKey, int level, JsonObject choices, int pvCurrent)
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

        /// <summary>Choices of features: key (≤ 60) → options (≤ 12, ≤ 40 characters each), ≤ 80 keys.</summary>
        private static JsonObject CleanChoices(JsonNode? node)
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
        private static JsonObject CleanUses(JsonNode? node)
        {
            var clean = new JsonObject();
            if (node is not JsonObject o) return clean;
            foreach (var (k, v) in o.Take(80))
                if (k.Length <= 60 && Int(v) is int n && n > 0) clean[k] = Math.Min(999, n);
            return clean;
        }

        /// <summary>Feats taken: a known key, its source, the level, the Ability Score Increases it gave (≤ 2).</summary>
        private static JsonArray CleanFeats(JsonNode? node)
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

        private static JsonArray CleanList(JsonNode? node, Func<JsonObject, JsonObject?> clean)
        {
            var list = new JsonArray();
            foreach (var item in (node as JsonArray ?? []).Take(MaxList))
                if (item is JsonObject o && clean(o) is JsonObject c) list.Add(c);
            return list;
        }

        private static JsonObject? CleanAttack(JsonObject a)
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

        private static JsonObject? CleanFeature(JsonObject f)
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

        private static string? Known(string? key, IEnumerable<string> known) => key != null && known.Contains(key) ? key : null;
        private static string? Str(JsonNode? n) => n is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;
        private static string? Text(JsonNode? n, int max) => Str(n) is string s ? (s.Length > max ? s[..max] : s) : null;

        private static int? Int(JsonNode? n)
        {
            if (n is not JsonValue v) return null;
            if (v.TryGetValue<int>(out var i)) return i;
            if (v.TryGetValue<double>(out var d) && double.IsFinite(d)) return (int)Math.Round(d);
            return null;
        }
    }
}
