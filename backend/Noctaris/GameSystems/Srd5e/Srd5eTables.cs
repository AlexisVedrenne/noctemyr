namespace Noctaris.GameSystems
{
    /// <summary>Tables of the SRD 5.2.1 the server needs: classes, armors, weapons, species, backgrounds, feats, spells known.</summary>
    public static class Srd5eTables
    {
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

        public static readonly string[] FeatSources = ["asi", "epic", "species", "class"];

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
        public static readonly string[] SmallSpecies = ["gnome", "halfling", "human", "tiefling"];

        public static readonly string[] MediumSpecies = ["dragonborn", "dwarf", "elf", "goliath", "human", "orc", "tiefling"];

        public static int Mod(int score) => (int)Math.Floor((score - 10) / 2.0);

        public static int ProficiencyBonus(int level) => 2 + (Math.Clamp(level, 1, 20) - 1) / 4;

        public static int[] Table(string t) => t.Split(' ').Select(int.Parse).ToArray();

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

        public static readonly string[] FullCasters = ["bard", "cleric", "druid", "sorcerer", "wizard"];
    }
}
