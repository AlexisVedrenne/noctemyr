namespace Noctaris.Entities
{
    /// <summary>ChatMessage.MessageType values.</summary>
    public static class ChatMessageTypes
    {
        public const int Text = 0;
        public const int DiceRoll = 1;
        public const int SecretRoll = 2;
        public const int SecretRollNotice = 3;
        /// <summary>Combat damage / heal line, seen by everyone.</summary>
        public const int CombatLog = 4;
        /// <summary>Combat damage / heal line, GMs and author only (HP hidden from players).</summary>
        public const int CombatLogGm = 5;
    }
}
