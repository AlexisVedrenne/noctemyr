using Noctaris.DTOs.Map;
using Noctaris.DTOs.World;

namespace Noctaris.Services.CharacterService
{
    /// <summary>
    /// "Hide the name from players": the name is replaced before it leaves the server (hiding it on screen
    /// protects nothing). For the GM's characters only: one that belongs to a player keeps its name, its
    /// owner has to see it and the players of a campaign get the same messages.
    /// Each method gives the players' view, or null when nothing is hidden (everyone gets the same).
    /// </summary>
    public static class HiddenNames
    {
        public const string Mask = "???";

        public static bool Hides(bool hideNameForPlayers, bool hasOwner) => hideNameForPlayers && !hasOwner;

        public static CharacterDto? PlayersView(CharacterDto c)
            => Hides(c.HideNameForPlayers, c.Owner != null) ? c.WithName(Mask) : null;

        public static TokenDto? PlayersView(TokenDto t)
            => t.Character is { } c && Hides(c.HideNameForPlayers, c.Owner != null) ? t.WithCharacter(c.WithName(Mask)) : null;

        public static List<CharacterDto> ForViewer(IEnumerable<CharacterDto> characters, bool isGameMaster)
            => characters.Select(c => isGameMaster ? c : PlayersView(c) ?? c).ToList();

        public static List<TokenDto> ForViewer(IEnumerable<TokenDto> tokens, bool isGameMaster)
            => tokens.Select(t => isGameMaster ? t : PlayersView(t) ?? t).ToList();
    }
}
