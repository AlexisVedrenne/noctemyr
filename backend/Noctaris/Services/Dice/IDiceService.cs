namespace Noctaris.Services.Dice
{
    public class DiceRollResult
    {
        public string Formula { get; set; } = string.Empty;
        public int DiceCount { get; set; }
        public int DiceSides { get; set; }
        public int[] Rolls { get; set; } = [];
        public int Modifier { get; set; }
        public int Total { get; set; }
        public string DetailsJson { get; set; } = "[]";
    }

    public interface IDiceService
    {
        bool IsDiceRoll(string content);
        DiceRollResult Roll(string formula);
    }
}
