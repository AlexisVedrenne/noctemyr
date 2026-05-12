using System.Text.Json;
using System.Text.RegularExpressions;

namespace Noctaris.Services.Dice
{
    public class DiceService : IDiceService
    {
        private static readonly Regex DiceRegex = new(
            @"^(\d*)d(\d+)([+-]\d+)?$",
            RegexOptions.IgnoreCase | RegexOptions.Compiled
        );

        private static readonly string[] RollPrefixes = ["/r ", "/roll "];
        private readonly Random _rng = new();

        public bool IsDiceRoll(string content)
        {
            var trimmed = content.Trim();
            return RollPrefixes.Any(p => trimmed.StartsWith(p, StringComparison.OrdinalIgnoreCase));
        }

        public DiceRollResult Roll(string formula)
        {
            // Retire le label optionnel entre crochets : "1d20+2 [Force]" → "1d20+2"
            var withoutLabel = Regex.Replace(formula.Trim(), @"\s*\[.*?\]\s*$", "");
            var cleaned = withoutLabel.Replace(" ", "");
            var match = DiceRegex.Match(cleaned);

            if (!match.Success)
                throw new ArgumentException($"Formule invalide : {formula}. Format attendu : 2d6+3");

            var countStr = match.Groups[1].Value;
            var diceCount = string.IsNullOrEmpty(countStr) ? 1 : int.Parse(countStr);
            var diceSides = int.Parse(match.Groups[2].Value);
            var modStr = match.Groups[3].Value;
            var modifier = string.IsNullOrEmpty(modStr) ? 0 : int.Parse(modStr);

            if (diceCount < 1 || diceCount > 100)
                throw new ArgumentException("Nombre de dés invalide (1-100).");
            if (diceSides < 2 || diceSides > 1000)
                throw new ArgumentException("Nombre de faces invalide (2-1000).");

            var rolls = Enumerable.Range(0, diceCount)
                .Select(_ => _rng.Next(1, diceSides + 1))
                .ToArray();

            var total = rolls.Sum() + modifier;

            return new DiceRollResult
            {
                Formula = cleaned,
                DiceCount = diceCount,
                DiceSides = diceSides,
                Rolls = rolls,
                Modifier = modifier,
                Total = total,
                DetailsJson = JsonSerializer.Serialize(rolls)
            };
        }
    }
}
