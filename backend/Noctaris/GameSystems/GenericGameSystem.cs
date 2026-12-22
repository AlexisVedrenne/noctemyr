using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Noctaris.Exceptions;

namespace Noctaris.GameSystems
{
    /// <summary>
    /// Generic system: the GM names the stats and skills of the campaign (groups), its gauges, its
    /// defense and its dice (die + value, or roll under the value). The campaign keeps these settings
    /// (Campaign.GameSystemConfig); a sheet keeps its values, extra lines, HP, gauges and abilities.
    /// Front mirror: game-systems/generic (types.ts parses both with the same limits).
    /// </summary>
    public class GenericGameSystem : IGameSystem
    {
        public string Key => "generic";
        public string Label => "Générique";

        public const int MaxGroups = 6;
        public const int MaxStats = 60;
        public const int MaxGauges = 4;
        public const int MaxExtras = 30;
        public const int MaxAbilities = 50;
        private const int MinValue = -999;
        private const int MaxValue = 9999;

        private static readonly Regex IdPattern = new(@"^[a-z0-9_-]{1,24}$", RegexOptions.Compiled);
        private static readonly Regex ColorPattern = new(@"^#[0-9a-fA-F]{6}$", RegexOptions.Compiled);
        private static readonly Regex RollPattern = new(@"^(\d{0,2})d(\d{1,4})([+-]\d{1,4})?$", RegexOptions.Compiled | RegexOptions.IgnoreCase);
        private static readonly int[] AddDice = [2, 3, 4, 6, 8, 10, 12, 20, 100];
        private static readonly int[] UnderDice = [20, 100];
        private static readonly int[] InitiativeDice = [4, 6, 8, 10, 12, 20, 100];
        /// <summary>How a group turns a value into the bonus added to the die: as is, D&amp;D ((v - 10) / 2 rounded down), half (rounded down), none.</summary>
        private static readonly string[] Modifiers = ["value", "dnd", "half", "none"];

        // ── Campaign settings ────────────────────────────────────────────────

        /// <summary>Starting names in the GM's language; same ids in both (front mirror: generic/types.ts defaultConfig).</summary>
        public string? DefaultConfig(bool english = false) => new JsonObject
        {
            ["rollMode"] = "add",
            ["dieCount"] = 1,
            ["dieSides"] = 20,
            ["groups"] = english
                ? new JsonArray
                {
                    Group("attributes", "Attributes", ("force", "Strength"), ("agilite", "Agility"), ("esprit", "Mind"), ("presence", "Presence")),
                    Group("skills", "Skills", ("athletisme", "Athletics"), ("discretion", "Stealth"), ("perception", "Perception"), ("persuasion", "Persuasion")),
                }
                : new JsonArray
                {
                    Group("attributes", "Caractéristiques", ("force", "Force"), ("agilite", "Agilité"), ("esprit", "Esprit"), ("presence", "Présence")),
                    Group("skills", "Compétences", ("athletisme", "Athlétisme"), ("discretion", "Discrétion"), ("perception", "Perception"), ("persuasion", "Persuasion")),
                },
            ["hp"] = new JsonObject { ["base"] = 10, ["statId"] = null, ["factor"] = 1 },
            ["gauges"] = new JsonArray(),
            ["defense"] = new JsonObject { ["enabled"] = true, ["name"] = english ? "Defense" : "Défense" },
            ["initiative"] = new JsonObject { ["dieSides"] = 20, ["statId"] = "agilite" },
        }.ToJsonString();

        private static JsonObject Group(string id, string name, params (string Id, string Name)[] stats)
        {
            var list = new JsonArray();
            foreach (var (sid, sname) in stats) list.Add(new JsonObject { ["id"] = sid, ["name"] = sname, ["default"] = 0 });
            return new JsonObject { ["id"] = id, ["name"] = name, ["modifier"] = "value", ["stats"] = list };
        }

        public string NormalizeConfig(string configJson)
        {
            JsonObject src;
            try { src = JsonNode.Parse(configJson) as JsonObject ?? throw new AppException("Réglages du système invalides.", 400); }
            catch (JsonException) { throw new AppException("Réglages du système invalides.", 400); }

            var mode = Str(src["rollMode"]) ?? "add";
            if (mode != "add" && mode != "under") throw new AppException("Mode de jet inconnu.", 400);
            var dieSides = Int(src["dieSides"]) ?? (mode == "under" ? 100 : 20);
            var dieCount = mode == "under" ? 1 : Int(src["dieCount"]) ?? 1;
            if (!(mode == "under" ? UnderDice : AddDice).Contains(dieSides) || dieCount < 1 || dieCount > 10)
                throw new AppException("Dé non pris en charge.", 400);

            var ids = new HashSet<string>();
            var groups = new JsonArray();
            var statCount = 0;
            var srcGroups = src["groups"] as JsonArray ?? [];
            if (srcGroups.Count > MaxGroups) throw new AppException("Trop de groupes (6 au plus).", 400);
            foreach (var g in srcGroups)
            {
                if (g is not JsonObject go) throw new AppException("Réglages du système invalides.", 400);
                var stats = new JsonArray();
                foreach (var s in go["stats"] as JsonArray ?? [])
                {
                    if (s is not JsonObject so) throw new AppException("Réglages du système invalides.", 400);
                    if (++statCount > MaxStats) throw new AppException("Trop de caractéristiques (60 au plus).", 400);
                    stats.Add(new JsonObject
                    {
                        ["id"] = UniqueId(so["id"], ids),
                        ["name"] = Name(so["name"], 40),
                        ["default"] = Math.Clamp(Int(so["default"]) ?? 0, MinValue, MaxValue),
                    });
                }
                var modifier = Str(go["modifier"]) ?? "value";
                if (!Modifiers.Contains(modifier)) throw new AppException("Modificateur inconnu.", 400);
                groups.Add(new JsonObject { ["id"] = UniqueId(go["id"], ids), ["name"] = Name(go["name"], 40), ["modifier"] = modifier, ["stats"] = stats });
            }

            var statIds = groups.SelectMany(g => (g!["stats"] as JsonArray)!).Select(s => (string)s!["id"]!).ToHashSet();

            // Maximum of the HP and of each gauge: a base, plus a stat times a factor (no stat = typed on each sheet).
            var hpSrc = src["hp"] as JsonObject;
            var hp = new JsonObject { ["base"] = Math.Clamp(Int(hpSrc?["base"]) ?? 10, 1, MaxValue) };
            Formula(hp, hpSrc, statIds);

            var gauges = new JsonArray();
            var srcGauges = src["gauges"] as JsonArray ?? [];
            if (srcGauges.Count > MaxGauges) throw new AppException("Trop de jauges (4 au plus).", 400);
            foreach (var g in srcGauges)
            {
                if (g is not JsonObject go) throw new AppException("Réglages du système invalides.", 400);
                var color = Str(go["color"]);
                if (color is null || !ColorPattern.IsMatch(color))
                    throw new AppException("Chaque jauge doit avoir un nom (24 caractères au plus) et une couleur #rrggbb.", 400);
                var gauge = new JsonObject
                {
                    ["id"] = UniqueId(go["id"], ids),
                    ["name"] = Name(go["name"], 24, "Chaque jauge doit avoir un nom (24 caractères au plus) et une couleur #rrggbb."),
                    ["color"] = color.ToLowerInvariant(),
                    ["max"] = Math.Clamp(Int(go["max"]) ?? 10, 0, MaxValue),
                };
                Formula(gauge, go, statIds);
                gauges.Add(gauge);
            }

            var def = src["defense"] as JsonObject;
            var defenseName = Str(def?["name"])?.Trim();
            var defense = new JsonObject
            {
                ["enabled"] = Bool(def?["enabled"]) ?? true,
                ["name"] = string.IsNullOrEmpty(defenseName) ? "Défense" : Truncate(defenseName, 24),
            };

            var ini = src["initiative"] as JsonObject;
            var iniDie = Int(ini?["dieSides"]) ?? 20;
            if (!InitiativeDice.Contains(iniDie)) throw new AppException("Dé non pris en charge.", 400);
            var iniStat = Str(ini?["statId"]);
            var initiative = new JsonObject
            {
                ["dieSides"] = iniDie,
                ["statId"] = iniStat is not null && statIds.Contains(iniStat) ? iniStat : null,
            };

            return new JsonObject
            {
                ["rollMode"] = mode,
                ["dieCount"] = dieCount,
                ["dieSides"] = dieSides,
                ["groups"] = groups,
                ["hp"] = hp,
                ["gauges"] = gauges,
                ["defense"] = defense,
                ["initiative"] = initiative,
            }.ToJsonString();
        }

        /// <summary>Copies a maximum's stat (a stat of the settings, else none) and factor (-100..100, 2 decimals).</summary>
        private static void Formula(JsonObject target, JsonObject? src, HashSet<string> statIds)
        {
            var statId = Str(src?["statId"]);
            var factor = Dbl(src?["factor"]) ?? 1;
            if (!double.IsFinite(factor) || Math.Abs(factor) > 100) throw new AppException("Facteur invalide (entre -100 et 100).", 400);
            target["statId"] = statId is not null && statIds.Contains(statId) ? statId : null;
            target["factor"] = Math.Round(factor, 2);
        }

        /// <summary>
        /// A maximum from the settings: base + the stat (the sheet's value, else its default) times the
        /// factor, rounded down, + the character's own adjustment; null when it has no stat (typed on the sheet).
        /// Front mirror: types.ts formulaMax.
        /// </summary>
        private static int? DerivedMax(JsonObject? formula, JsonObject sheet, JsonObject cfg, int adjust)
        {
            var statId = Str(formula?["statId"]);
            if (statId is null) return null;
            var stat = (cfg["groups"] as JsonArray ?? []).SelectMany(g => g?["stats"] as JsonArray ?? []).FirstOrDefault(s => Str(s?["id"]) == statId);
            if (stat is null) return null;
            var value = Int(sheet["values"]?[statId]) ?? Int(stat["default"]) ?? 0;
            return (Int(formula!["base"]) ?? Int(formula["max"]) ?? 0) + (int)Math.Floor(value * (Dbl(formula["factor"]) ?? 1)) + adjust;
        }

        public int InitiativeDieFor(string? config)
        {
            var die = Int(ParseObject(config)?["initiative"]?["dieSides"]);
            return die is int d && InitiativeDice.Contains(d) ? d : 20;
        }

        /// <summary>
        /// The bonus of the stat chosen in the settings: its value (the sheet's, else the stat's default)
        /// turned by its group's modifier; 0 without one.
        /// </summary>
        public int GetInitiativeBonus(string? sheetData, string? config)
        {
            var cfg = ParseObject(config);
            var statId = Str(cfg?["initiative"]?["statId"]);
            if (statId is null) return 0;
            foreach (var g in cfg?["groups"] as JsonArray ?? [])
            {
                var stat = (g?["stats"] as JsonArray ?? []).FirstOrDefault(s => Str(s?["id"]) == statId);
                if (stat is null) continue;
                var value = Int(ParseObject(sheetData)?["values"]?[statId]) ?? Int(stat["default"]) ?? 0;
                return Bonus(Str(g?["modifier"]), value);
            }
            return 0;
        }

        /// <summary>Bonus added to the die for a value, by a group's modifier (front mirror: types.ts bonusOf).</summary>
        public static int Bonus(string? modifier, int value) => modifier switch
        {
            "dnd" => (int)Math.Floor((value - 10) / 2.0),
            "half" => (int)Math.Floor(value / 2.0),
            "none" => 0,
            _ => value,
        };

        // ── Sheet ────────────────────────────────────────────────────────────

        public string ComputeSheet(string? currentSheetData, string patchJson) => ComputeSheet(currentSheetData, patchJson, null);

        /// <summary>HP and gauges read with the settings: a maximum from a formula follows the stat at once.</summary>
        public (int Current, int Max) GetHp(string? sheetData, string? config)
        {
            var cfg = ParseObject(config);
            if (cfg is null || string.IsNullOrWhiteSpace(sheetData)) return ((IGameSystem)this).GetHp(sheetData);
            var sheet = Normalize(ParseObject(sheetData) ?? new JsonObject(), cfg);
            return (Int(sheet["pvCurrent"]) ?? 0, Int(sheet["pvMax"]) ?? 0);
        }

        public string ComputeSheet(string? currentSheetData, string patchJson, string? config)
        {
            var sheet = ParseObject(currentSheetData) ?? new JsonObject();
            JsonObject patch;
            try { patch = JsonNode.Parse(patchJson) as JsonObject ?? new JsonObject(); }
            catch (JsonException) { throw new AppException("Fiche invalide.", 400); }

            foreach (var (key, value) in patch)
            {
                // Values and gauges merge key by key (null removes one); the rest is replaced.
                if ((key == "values" || key == "gauges") && value is JsonObject part)
                {
                    var target = sheet[key] as JsonObject ?? new JsonObject();
                    foreach (var (k, v) in part)
                    {
                        if (v is null) target.Remove(k);
                        else target[k] = v.DeepClone();
                    }
                    sheet[key] = target;
                }
                else sheet[key] = value?.DeepClone();
            }
            return Normalize(sheet, ParseObject(config)).ToJsonString();
        }

        public int GetDefense(string sheetData) => Int(ParseObject(sheetData)?["defense"]) ?? 10;

        private static JsonObject Normalize(JsonObject src, JsonObject? cfg)
        {
            var values = new JsonObject();
            foreach (var (k, v) in src["values"] as JsonObject ?? [])
                if (IdPattern.IsMatch(k) && Int(v) is int n) values[k] = Math.Clamp(n, MinValue, MaxValue);

            var extras = new JsonArray();
            var srcExtras = src["extras"] as JsonArray ?? [];
            if (srcExtras.Count > MaxExtras) throw new AppException("Trop de lignes sur la fiche.", 400);
            var extraIds = new HashSet<string>();
            foreach (var e in srcExtras.OfType<JsonObject>())
            {
                // The group it is shown in (a group of the settings); none = the sheet's "other lines".
                var groupId = Str(e["groupId"]);
                extras.Add(new JsonObject
                {
                    ["id"] = UniqueId(e["id"], extraIds),
                    ["name"] = Truncate(Str(e["name"])?.Trim() ?? "", 40),
                    ["value"] = Math.Clamp(Int(e["value"]) ?? 0, MinValue, MaxValue),
                    ["groupId"] = groupId is not null && IdPattern.IsMatch(groupId) ? groupId : null,
                });
            }

            // A maximum from the settings' formula wins over the stored one (kept up to date for the combat).
            var withValues = new JsonObject { ["values"] = values.DeepClone() };
            var pvBonus = Math.Clamp(Int(src["pvBonus"]) ?? 0, MinValue, MaxValue);
            var pvMax = Math.Clamp(
                (cfg is null ? null : DerivedMax(cfg["hp"] as JsonObject, withValues, cfg, pvBonus)) ?? Int(src["pvMax"]) ?? 10, 1, MaxValue);
            var pvCurrent = Math.Clamp(Int(src["pvCurrent"]) ?? pvMax, 0, pvMax);

            var gauges = new JsonObject();
            var srcGaugeValues = src["gauges"] as JsonObject ?? [];
            foreach (var (k, v) in srcGaugeValues)
            {
                if (!IdPattern.IsMatch(k) || v is not JsonObject g) continue;
                var bonus = Math.Clamp(Int(g["bonus"]) ?? 0, MinValue, MaxValue);
                var formula = (cfg?["gauges"] as JsonArray ?? []).OfType<JsonObject>().FirstOrDefault(x => Str(x["id"]) == k);
                var max = Math.Clamp((cfg is null ? null : DerivedMax(formula, withValues, cfg, bonus)) ?? Int(g["max"]) ?? 10, 0, MaxValue);
                gauges[k] = new JsonObject { ["current"] = Math.Clamp(Int(g["current"]) ?? max, 0, max), ["max"] = max, ["bonus"] = bonus };
            }
            // A gauge with a formula and no line on the sheet yet: full at its maximum.
            foreach (var formula in (cfg?["gauges"] as JsonArray ?? []).OfType<JsonObject>())
            {
                var id = Str(formula["id"]);
                if (id is null || gauges.ContainsKey(id) || DerivedMax(formula, withValues, cfg!, 0) is not int m) continue;
                m = Math.Clamp(m, 0, MaxValue);
                gauges[id] = new JsonObject { ["current"] = m, ["max"] = m, ["bonus"] = 0 };
            }

            var abilities = new JsonArray();
            var srcAbilities = src["abilities"] as JsonArray ?? [];
            if (srcAbilities.Count > MaxAbilities) throw new AppException("Trop de lignes sur la fiche.", 400);
            var abilityIds = new HashSet<string>();
            foreach (var a in srcAbilities.OfType<JsonObject>())
            {
                var roll = Str(a["roll"])?.Replace(" ", "") ?? "";
                if (roll.Length > 0 && !ValidRoll(roll)) throw new AppException("Formule de jet invalide (ex. 2d6+1).", 400);
                abilities.Add(new JsonObject
                {
                    ["id"] = UniqueId(a["id"], abilityIds),
                    ["name"] = Truncate(Str(a["name"])?.Trim() ?? "", 60),
                    ["description"] = Truncate(Str(a["description"]) ?? "", 2000),
                    ["roll"] = roll.ToLowerInvariant(),
                });
            }

            return new JsonObject
            {
                ["values"] = values,
                ["extras"] = extras,
                ["pvMax"] = pvMax,
                ["pvCurrent"] = pvCurrent,
                ["pvBonus"] = pvBonus,
                ["gauges"] = gauges,
                ["defense"] = Math.Clamp(Int(src["defense"]) ?? 10, MinValue, MaxValue),
                ["abilities"] = abilities,
            };
        }

        /// <summary>Same limits as the chat's dice: 1-100 dice of 2-1000 faces.</summary>
        private static bool ValidRoll(string roll)
        {
            var m = RollPattern.Match(roll);
            if (!m.Success) return false;
            var count = m.Groups[1].Value.Length == 0 ? 1 : int.Parse(m.Groups[1].Value);
            var sides = int.Parse(m.Groups[2].Value);
            return count is >= 1 and <= 100 && sides is >= 2 and <= 1000;
        }

        // ── Helpers ──────────────────────────────────────────────────────────

        private static JsonObject? ParseObject(string? json)
        {
            if (string.IsNullOrWhiteSpace(json)) return null;
            try { return JsonNode.Parse(json) as JsonObject; } catch (JsonException) { return null; }
        }

        private static string? Str(JsonNode? n) => n is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;
        private static bool? Bool(JsonNode? n) => n is JsonValue v && v.TryGetValue<bool>(out var b) ? b : null;
        private static double? Dbl(JsonNode? n) => n is JsonValue v && v.TryGetValue<double>(out var d) ? d : null;
        private static int? Int(JsonNode? n)
        {
            if (n is not JsonValue v) return null;
            if (v.TryGetValue<int>(out var i)) return i;
            if (v.TryGetValue<double>(out var d) && double.IsFinite(d)) return (int)Math.Clamp(Math.Round(d), int.MinValue, int.MaxValue);
            return null;
        }

        private static string Truncate(string s, int max) => s.Length <= max ? s : s[..max];

        private static string Name(JsonNode? n, int max, string? error = null)
        {
            var s = Str(n)?.Trim();
            if (string.IsNullOrEmpty(s) || s.Length > max)
                throw new AppException(error ?? "Chaque groupe et chaque caractéristique doit avoir un nom (40 caractères au plus).", 400);
            return s;
        }

        private static string UniqueId(JsonNode? n, HashSet<string> seen)
        {
            var id = Str(n);
            if (id is null || !IdPattern.IsMatch(id) || !seen.Add(id))
                throw new AppException("Identifiant manquant ou en double.", 400);
            return id;
        }
    }
}
