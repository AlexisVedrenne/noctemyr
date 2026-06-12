using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Helpers;
using Noctaris.Repositories.ChatRepo;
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
        private readonly NoctarisContext _context;

        public ChatService(IChatRepository chatRepository, IMapper mapper, IRealtimeNotifier realtime, IDiceService dice, NoctarisContext context)
        {
            _chatRepository = chatRepository;
            _mapper = mapper;
            _realtime = realtime;
            _dice = dice;
            _context = context;
        }

        private async Task EnsureIsMjAsync(Guid campaignId, Guid userId)
        {
            var campaign = await _context.Campaigns
                .Include(c => c.World).ThenInclude(w => w.Owner)
                .SingleOrDefaultAsync(c => c.Id == campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);

            if (campaign.World?.Owner?.Id == userId) return;

            var role = await _context.CampaignRoles
                .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId);

            if (role?.Name != CampaignRole.GameMaster)
                throw new AppException("Accès réservé au maître de jeu.", 403);
        }

        public async Task<ICollection<ChatMessageDto>> FetchByCampaignAsync(Guid campaignId, Guid userId)
        {
            var messages = await _chatRepository.FetchByCampaignAsync(campaignId);
            var filtered = messages.Where(m => m.MessageType != 2 || m.UserId == userId).ToList();
            return _mapper.Map<ICollection<ChatMessageDto>>(filtered);
        }

        private async Task<bool> IsMjInCampaign(Guid campaignId, Guid userId)
        {
            var campaign = await _context.Campaigns
                .Include(c => c.World).ThenInclude(w => w.Owner)
                .SingleOrDefaultAsync(c => c.Id == campaignId);
            if (campaign?.World?.Owner?.Id == userId) return true;
            var role = await _context.CampaignRoles
                .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId);
            return role?.Name == CampaignRole.GameMaster;
        }

        public async Task<ChatMessageDto> CreateMessageAsync(CreateChatMessageDto dto, string? originClientId, Guid userId, string userPseudo)
        {
            if (string.IsNullOrWhiteSpace(dto.Content))
                throw new AppException("Le contenu du message ne peut pas être vide.", 400);

            var secretPrefixes = new[] { "/sr ", "/sr" };
            var isSecretRoll = secretPrefixes.Any(p => dto.Content.TrimStart().StartsWith(p, StringComparison.OrdinalIgnoreCase));
            var isDiceRoll = isSecretRoll || _dice.IsDiceRoll(dto.Content);

            if (isDiceRoll && !await IsMjInCampaign(dto.CampaignId, userId))
            {
                var campaign = await _context.Campaigns.FindAsync(dto.CampaignId);
                var settings = CampaignSettingsHelper.Parse(campaign?.SettingsJson);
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
                        IsShow = true,
                        CreatedAt = DateTime.UtcNow,
                        UpdatedAt = DateTime.UtcNow,
                    };
                    var savedSecret = await _chatRepository.CreateAsync(secretMsg);
                    var secret = _mapper.Map<ChatMessageDto>(savedSecret);
                    await _realtime.BroadcastSecretRoll(userId.ToString(), dto.CampaignId.ToString(), secret, originClientId ?? string.Empty);

                    // Notification publique (type 3) : tous voient qu'un jet secret a été lancé, résultat masqué
                    var notif = new ChatMessageDto
                    {
                        Id = Guid.NewGuid(),
                        Content = roll.Formula,
                        SenderPseudo = userPseudo,
                        SenderUserId = userId,
                        MessageType = 3,
                        DiceFormula = roll.Formula,
                        IsShow = true,
                        CreatedAt = secretMsg.CreatedAt,
                        UpdatedAt = secretMsg.UpdatedAt,
                    };
                    await _realtime.BroadcastMessageCreated(dto.CampaignId.ToString(), notif, originClientId ?? string.Empty);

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

            await EnsureIsMjAsync(message.CampaignId, userId);

            await _chatRepository.DeleteAsync(message);

            await _realtime.BroadcastMessageDeleted(message.CampaignId.ToString(), id.ToString(), originClientId ?? string.Empty);
        }
    }
}
