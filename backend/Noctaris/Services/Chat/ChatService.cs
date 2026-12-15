using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Helpers;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.ChatRepo;
using Noctaris.Services.Access;
using Noctaris.Services.Dice;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.ChatService
{
    public class ChatService : IChatService
    {
        private readonly IChatRepository _chatRepository;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;
        private readonly IDiceService _dice;
        private readonly ICampaignRepository _campaignRepository;
        private readonly ICampaignAccessService _access;
        private readonly ICharacterRepository _characters;

        public ChatService(IChatRepository chatRepository, IMapper mapper, IRealtimeNotifier realtime, IDiceService dice,
            ICampaignRepository campaignRepository, ICampaignAccessService access, ICharacterRepository characters)
        {
            _chatRepository = chatRepository;
            _mapper = mapper;
            _realtime = realtime;
            _dice = dice;
            _campaignRepository = campaignRepository;
            _access = access;
            _characters = characters;
        }

        public async Task<ICollection<ChatMessageDto>> FetchByCampaignAsync(Guid campaignId, Guid userId)
        {
            await _access.EnsureMemberAsync(campaignId, userId);

            var messages = await _chatRepository.FetchByCampaignAsync(campaignId);
            var isGm = await _access.IsGameMasterAsync(campaignId, userId);
            // Secret rolls: author and GMs; their "result hidden" notice: the other players.
            // Whispers: sender and recipient only (GM included in that rule). GM combat logs: GMs and author.
            var filtered = messages
                .Where(m => m.MessageType != ChatMessageTypes.SecretRoll || m.UserId == userId || isGm)
                .Where(m => m.MessageType != ChatMessageTypes.SecretRollNotice || (!isGm && m.UserId != userId))
                .Where(m => m.MessageType != ChatMessageTypes.CombatLogGm || isGm || m.UserId == userId)
                .Where(m => m.TargetUserId == null || m.UserId == userId || m.TargetUserId == userId)
                .ToList();
            return _mapper.Map<ICollection<ChatMessageDto>>(filtered);
        }

        public async Task PostCombatLogAsync(Guid campaignId, Guid userId, string userPseudo, string content, bool gmOnly, string? originClientId)
        {
            var saved = await _chatRepository.CreateAsync(new ChatMessage
            {
                Id = Guid.NewGuid(),
                Content = content,
                UserId = userId,
                SenderPseudo = userPseudo,
                CampaignId = campaignId,
                MessageType = gmOnly ? ChatMessageTypes.CombatLogGm : ChatMessageTypes.CombatLog,
                IsShow = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            });
            var dto = _mapper.Map<ChatMessageDto>(saved);
            if (!gmOnly)
                await _realtime.BroadcastMessageCreated(campaignId.ToString(), dto, originClientId ?? string.Empty);
            else
                await _realtime.BroadcastGameMasterMessage(campaignId.ToString(), userId.ToString(),
                    await _access.IsGameMasterAsync(campaignId, userId), dto, originClientId ?? string.Empty);
        }

        public async Task<ChatMessageDto> CreateMessageAsync(CreateChatMessageDto dto, string? originClientId, Guid userId, string userPseudo)
        {
            await _access.EnsureMemberAsync(dto.CampaignId, userId);

            if (string.IsNullOrWhiteSpace(dto.Content))
                throw new AppException("Le contenu du message ne peut pas être vide.", 400);

            if (dto.TargetUserId is Guid targetId && !await _access.IsMemberAsync(dto.CampaignId, targetId))
                throw new AppException("Destinataire introuvable dans cette campagne.", 400);

            if (dto.AuthorId is Guid authorId && !await _characters.ExistsInCampaignAsync(authorId, dto.CampaignId))
                throw new AppException("Personnage introuvable dans cette campagne.", 400);

            // Speaking as a character: the GM as anyone, a player only as one of their own.
            if (dto.AuthorId is Guid speakerId && !await _access.IsGameMasterAsync(dto.CampaignId, userId))
            {
                var speaker = await _characters.FetchCharacterByIdAsync(speakerId);
                if (speaker?.Owner?.Id != userId)
                    throw new AppException("Vous ne pouvez pas parler au nom de ce personnage.", 403);
            }

            var secretPrefixes = new[] { "/sr ", "/sr" };
            var isSecretRoll = secretPrefixes.Any(p => dto.Content.TrimStart().StartsWith(p, StringComparison.OrdinalIgnoreCase));
            var isDiceRoll = isSecretRoll || _dice.IsDiceRoll(dto.Content);

            if (isDiceRoll && !await _access.IsGameMasterAsync(dto.CampaignId, userId))
            {
                var settings = CampaignSettingsHelper.Parse(await _campaignRepository.GetSettingsJsonAsync(dto.CampaignId));
                if (!settings.Permissions.PlayersCanRollDice)
                    throw new AppException("Les jets de dés sont désactivés pour les joueurs.", 403);
            }

            if (isSecretRoll)
            {
                var formula = dto.Content.Trim();
                foreach (var p in secretPrefixes)
                {
                    if (formula.StartsWith(p, StringComparison.OrdinalIgnoreCase))
                    { formula = formula[p.Length..].Trim(); break; }
                }
                if (string.IsNullOrWhiteSpace(formula))
                    throw new AppException("Formule manquante pour le jet secret.", 400);
                // Label "[Stealth]": kept on the result (roller and GMs), never on the others' notice.
                var secretLabel = System.Text.RegularExpressions.Regex.Match(formula, @"\[(.+?)\]\s*$");
                try
                {
                    var roll = _dice.Roll(formula);
                    var secretMsg = new ChatMessage
                    {
                        Id = Guid.NewGuid(),
                        Content = roll.Formula,
                        AuthorId = dto.AuthorId,
                        UserId = userId,
                        SenderPseudo = userPseudo,
                        CampaignId = dto.CampaignId,
                        MessageType = 2,
                        DiceFormula = roll.Formula,
                        DiceTotal = roll.Total,
                        DiceDetails = roll.DetailsJson,
                        DiceLabel = secretLabel.Success ? secretLabel.Groups[1].Value : null,
                        IsShow = true,
                        CreatedAt = DateTime.UtcNow,
                        UpdatedAt = DateTime.UtcNow,
                    };
                    var savedSecret = await _chatRepository.CreateAsync(secretMsg);
                    var secret = _mapper.Map<ChatMessageDto>(savedSecret);
                    await _realtime.BroadcastSecretRoll(userId.ToString(), dto.CampaignId.ToString(), secret, originClientId ?? string.Empty);

                    // Notice (type 3) for the other players: a secret roll was made, result hidden. Saved, so a
                    // player opening the chat later still sees it (the GMs see the result itself).
                    var notice = await _chatRepository.CreateAsync(new ChatMessage
                    {
                        Id = Guid.NewGuid(),
                        Content = roll.Formula,
                        AuthorId = dto.AuthorId,
                        UserId = userId,
                        SenderPseudo = userPseudo,
                        CampaignId = dto.CampaignId,
                        MessageType = ChatMessageTypes.SecretRollNotice,
                        DiceFormula = roll.Formula,
                        IsShow = true,
                        CreatedAt = secretMsg.CreatedAt,
                        UpdatedAt = secretMsg.UpdatedAt,
                    });
                    await _realtime.BroadcastSecretRollNotice(dto.CampaignId.ToString(), _mapper.Map<ChatMessageDto>(notice), originClientId ?? string.Empty);

                    return secret;
                }
                catch (ArgumentException ex)
                {
                    throw new AppException(ex.Message, 400);
                }
            }

            var message = new ChatMessage
            {
                Id = Guid.NewGuid(),
                Content = dto.Content.Trim(),
                AuthorId = dto.AuthorId,
                UserId = userId,
                SenderPseudo = userPseudo,
                CampaignId = dto.CampaignId,
                TargetUserId = dto.TargetUserId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
                IsShow = true,
                MessageType = 0
            };

            if (_dice.IsDiceRoll(dto.Content))
            {
                var prefixes = new[] { "/r ", "/roll " };
                var formula = dto.Content.Trim();
                foreach (var prefix in prefixes)
                {
                    if (formula.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                    {
                        formula = formula[prefix.Length..].Trim();
                        break;
                    }
                }

                // Extrait le label optionnel entre crochets : "1d20+2 [Force]"
                string? diceLabel = null;
                var labelMatch = System.Text.RegularExpressions.Regex.Match(formula, @"\[(.+?)\]\s*$");
                if (labelMatch.Success)
                    diceLabel = labelMatch.Groups[1].Value;

                try
                {
                    var roll = _dice.Roll(formula); // DiceService strip le label avant parsing
                    message.MessageType = 1;
                    message.Content = diceLabel != null ? $"{roll.Formula} [{diceLabel}]" : roll.Formula;
                    message.DiceFormula = roll.Formula;
                    message.DiceTotal = roll.Total;
                    message.DiceDetails = roll.DetailsJson;
                    message.DiceLabel = diceLabel;
                }
                catch (ArgumentException ex)
                {
                    throw new AppException(ex.Message, 400);
                }
            }

            var created = await _chatRepository.CreateAsync(message);
            var result = _mapper.Map<ChatMessageDto>(created);

            if (dto.TargetUserId.HasValue)
                await _realtime.BroadcastPrivateMessage(userId.ToString(), dto.TargetUserId.Value.ToString(), dto.CampaignId.ToString(), result, originClientId ?? string.Empty);
            else
                await _realtime.BroadcastMessageCreated(dto.CampaignId.ToString(), result, originClientId ?? string.Empty);

            return result;
        }

        public async Task DeleteMessageAsync(Guid id, Guid userId, string? originClientId)
        {
            var message = await _chatRepository.FetchByIdAsync(id);
            if (message == null)
                throw new AppException("Message introuvable.", 404);

            await _access.EnsureGameMasterAsync(message.CampaignId, userId);

            await _chatRepository.DeleteAsync(message);

            await _realtime.BroadcastMessageDeleted(message.CampaignId.ToString(), id.ToString(), originClientId ?? string.Empty);
        }
    }
}
