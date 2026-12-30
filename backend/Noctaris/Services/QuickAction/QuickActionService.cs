using Noctaris.DTOs.QuickAction;
using Noctaris.Exceptions;
using Noctaris.Repositories.QuickActionRepo;
using Noctaris.Services.Access;
using Noctaris.Services.Dice;
using Noctaris.Services.Realtime;
using QuickActionEntity = Noctaris.Entities.QuickAction;

namespace Noctaris.Services.QuickAction
{
    public interface IQuickActionService
    {
        Task<List<QuickActionDto>> FetchAsync(Guid characterId, Guid userId, Guid? campaignId);
        Task<List<QuickActionDto>> SaveAsync(Guid characterId, Guid userId, Guid? campaignId, List<QuickActionDto> list, string originClientId);
    }

    /// <summary>
    /// Shortcuts of a user for a character they control (their own, or any for the GM). The server keeps the keys
    /// of the sheet's actions as they are: only the front of the game system knows them.
    /// </summary>
    public class QuickActionService : IQuickActionService
    {
        public const int MaxActions = 12;
        public const int MaxLabel = 60;
        public const int MaxKey = 120;
        public const int MaxFormula = 30;

        private readonly IQuickActionRepository _repo;
        private readonly ICampaignAccessService _access;
        private readonly IDiceService _dice;
        private readonly IRealtimeNotifier _realtime;

        public QuickActionService(IQuickActionRepository repo, ICampaignAccessService access, IDiceService dice, IRealtimeNotifier realtime)
        {
            _repo = repo;
            _access = access;
            _dice = dice;
            _realtime = realtime;
        }

        // Arranging one's own bar changes nothing in the game: allowed whatever the status of the campaign.
        private Task<Guid> EnsureControlAsync(Guid characterId, Guid userId, Guid? campaignId)
            => _access.EnsureCanControlCharacterAsync(characterId, userId, PlayerActionScope.None, campaignId);

        private static QuickActionDto ToDto(QuickActionEntity q) => new()
        {
            Id = q.Id,
            ActionKey = q.ActionKey,
            Formula = q.Formula,
            Label = q.Label,
        };

        public async Task<List<QuickActionDto>> FetchAsync(Guid characterId, Guid userId, Guid? campaignId)
        {
            var contextId = await EnsureControlAsync(characterId, userId, campaignId);
            return (await _repo.FetchAsync(userId, characterId, contextId)).Select(ToDto).ToList();
        }

        public async Task<List<QuickActionDto>> SaveAsync(Guid characterId, Guid userId, Guid? campaignId, List<QuickActionDto> list, string originClientId)
        {
            var contextId = await EnsureControlAsync(characterId, userId, campaignId);
            if (list.Count > MaxActions) throw new AppException("Trop de raccourcis.", 400);

            var actions = list.Select((dto, i) =>
            {
                var (key, formula, label) = Validate(dto);
                return new QuickActionEntity
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    CharacterId = characterId,
                    CampaignId = contextId,
                    ActionKey = key,
                    Formula = formula,
                    Label = label,
                    Position = i,
                };
            }).ToList();
            var keys = actions.Where(a => a.ActionKey != null).Select(a => a.ActionKey).ToList();
            if (keys.Distinct().Count() != keys.Count) throw new AppException("Ce raccourci est déjà dans la barre.", 400);

            await _repo.ReplaceAsync(userId, characterId, contextId, actions);
            var result = actions.Select(ToDto).ToList();
            await _realtime.BroadcastQuickActionsChanged(userId, contextId.ToString(), characterId.ToString(), result, originClientId);
            return result;
        }

        private (string? Key, string? Formula, string Label) Validate(QuickActionDto? dto)
        {
            var key = dto?.ActionKey?.Trim();
            var formula = dto?.Formula?.Replace(" ", "");
            var label = (dto?.Label ?? string.Empty).Trim();
            if (string.IsNullOrEmpty(key)) key = null;
            if (string.IsNullOrEmpty(formula)) formula = null;

            // An action of the sheet or a free roll, never both.
            if ((key == null) == (formula == null) || key?.Length > MaxKey) throw new AppException("Raccourci invalide.", 400);
            if (label.Length == 0) throw new AppException("Le nom du raccourci est obligatoire.", 400);
            if (label.Length > MaxLabel) throw new AppException("Le nom du raccourci est trop long.", 400);
            if (formula != null && !IsRollable(formula)) throw new AppException("Formule de dés invalide.", 400);
            return (key, formula, label);
        }

        // Same reader as the chat: what is accepted here can be rolled there.
        private bool IsRollable(string formula)
        {
            if (formula.Length > MaxFormula || formula.Contains('[')) return false;
            try
            {
                _dice.Roll(formula);
                return true;
            }
            catch (Exception e) when (e is ArgumentException or OverflowException)
            {
                return false;
            }
        }
    }
}
