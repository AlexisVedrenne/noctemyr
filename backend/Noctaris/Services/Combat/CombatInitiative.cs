using Noctaris.DTOs.Combat;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.GameSystems;
using Noctaris.Repositories.CombatRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.ChatService;

namespace Noctaris.Services.Combat
{
    /// <summary>A token enters the fight: initiative rolled by the server, place in the turn order, chat line.</summary>
    public sealed class CombatInitiative
    {
        private readonly ICombatRepository _repo;
        private readonly ITokenRepository _tokens;
        private readonly IChatService _chat;
        private readonly CombatSheetReader _sheets;

        public CombatInitiative(ICombatRepository repo, ITokenRepository tokens, IChatService chat, CombatSheetReader sheets)
        {
            _repo = repo;
            _tokens = tokens;
            _chat = chat;
            _sheets = sheets;
        }

        /// <summary>
        /// Adds a token to a loaded session with a server-rolled initiative, inserted in the turn order,
        /// HP mirrored from its sheet (the game system's defaults for a sheet never saved). Players'
        /// rolls are logged (in the language of whoever acts) to everyone, other tokens' (NPCs, maybe unseen) to the GMs only.
        /// </summary>
        public async Task<InitiativeRollDto> AddTokenAsync(CombatSession session, Token token, IGameSystem gameSystem, string? systemConfig, Guid userId, string userPseudo, string clientId, bool english)
        {
            if (session.Participants.Any(p => p.TokenId == token.Id))
                throw new AppException("Ce token participe déjà au combat.", 409);

            var sheet = await _sheets.SheetOfAsync(token, token.Character, session.CampaignId);
            if (token.Character != null && string.IsNullOrWhiteSpace(sheet)) sheet = gameSystem.DefaultSheet();

            var die = Math.Max(2, gameSystem.InitiativeDieFor(systemConfig));
            var rolled = Random.Shared.Next(1, die + 1);
            // Advantage / Disadvantage of the game system (5E: armor without training): two dice, keep one.
            var edge = Math.Sign(gameSystem.InitiativeEdge(sheet));
            int? dropped = null;
            if (edge != 0)
            {
                var other = Random.Shared.Next(1, die + 1);
                var kept = edge > 0 ? Math.Max(rolled, other) : Math.Min(rolled, other);
                dropped = kept == rolled ? other : rolled;
                rolled = kept;
            }
            var bonus = gameSystem.GetInitiativeBonus(sheet, systemConfig);
            var roll = new InitiativeRollDto { Die = die, Roll = rolled, Bonus = bonus, Total = rolled + bonus, Dropped = dropped, Edge = edge };

            // Before the first one (in the current order, which the GM may have rearranged) with a lower
            // initiative; ties go after. Orders are rewritten 0..n-1 around the new slot.
            var ordered = session.Participants.OrderBy(p => p.Order).ToList();
            var insertPos = ordered.FindIndex(p => p.Initiative < roll.Total);
            if (insertPos < 0) insertPos = ordered.Count;

            // Shift the tracked entities (not raw SQL): the returned / broadcast session must carry
            // the new orders, a raw UPDATE left the loaded participants with stale, duplicated ones.
            for (var i = 0; i < ordered.Count; i++)
                ordered[i].Order = i < insertPos ? i : i + 1;

            if (ordered.Count > 0 && session.CurrentTurnIndex >= insertPos)
                session.CurrentTurnIndex++;

            // HP mirror filled from the sheet: what clients that do not have the token loaded show.
            var (currentHp, maxHp) = string.IsNullOrWhiteSpace(sheet) ? (0, 0) : gameSystem.GetHp(sheet, systemConfig);
            var name = await ParticipantNameAsync(token);

            await _repo.JoinAsync(session, new CombatParticipant
            {
                Id = Guid.NewGuid(),
                CombatSessionId = session.Id,
                TokenId = token.Id,
                CharacterId = token.Character?.Id,
                Name = name,
                Initiative = roll.Total,
                CurrentHp = currentHp,
                MaxHp = maxHp,
                HpVisible = true,
                Order = insertPos,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            });

            var edgeName = (roll.Edge > 0, english) switch
            {
                (true, true) => "Advantage",
                (false, true) => "Disadvantage",
                (true, false) => "Avantage",
                (false, false) => "Désavantage",
            };
            var colon = english ? ":" : " :";
            var edgeText = roll.Dropped is int drop ? $" ({edgeName}, {drop} {(english ? "dropped" : "écarté")})" : "";
            var detail = $"d{roll.Die}{colon} {roll.Roll}{edgeText}";
            if (roll.Bonus != 0) detail += $" {(roll.Bonus > 0 ? "+" : "−")} {Math.Abs(roll.Bonus)}";
            var gmOnly = token.Character?.Owner == null;
            await _chat.PostCombatLogAsync(session.CampaignId, userId, userPseudo, (english ? $"Initiative of {name}: " : $"Initiative de {name} : ") + $"{roll.Total} ({detail})", gmOnly, clientId);
            return roll;
        }

        /// <summary>
        /// "Gobelin 2" when the character has several tokens on the level: same numbering as the map
        /// (token ids in order, utils/tokenLabel.ts), so the list and the chat say which one.
        /// </summary>
        private async Task<string> ParticipantNameAsync(Token token)
        {
            var name = token.Character?.Name ?? "Inconnu";
            if (token.Character == null) return name;
            var ids = (await _tokens.FetchAllTokenInStageAsync(token.StageId))
                .Where(t => t.Character?.Id == token.Character.Id)
                .Select(t => t.Id.ToString())
                .OrderBy(id => id, StringComparer.Ordinal)
                .ToList();
            return ids.Count > 1 ? $"{name} {ids.IndexOf(token.Id.ToString()) + 1}" : name;
        }
    }
}
