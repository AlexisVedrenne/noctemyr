namespace Noctaris.Services.CharacterService
{
    /// <summary>
    /// "Hide the name from players": the name is replaced before it leaves the server (hiding it on screen
    /// protects nothing). For the GM's characters only: one that belongs to a player keeps its name, its
    /// owner has to see it and the players of a campaign get the same messages.
    /// </summary>
    public static class HiddenNames
    {
        public const string Mask = "???";

        public static bool Hides(bool hideNameForPlayers, bool hasOwner) => hideNameForPlayers && !hasOwner;
    }
}
