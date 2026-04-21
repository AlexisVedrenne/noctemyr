using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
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

        public ChatService(IChatRepository chatRepository, IMapper mapper, IRealtimeNotifier realtime, IDiceService dice)
        {
            _chatRepository = chatRepository;
            _mapper = mapper;
            _realtime = realtime;
            _dice = dice;
        }

        public async Task<ICollection<ChatMessageDto>> FetchByCampaignAsync(Guid campaignId)
        {
            var messages = await _chatRepository.FetchByCampaignAsync(campaignId);
            return _mapper.Map<ICollection<ChatMessageDto>>(messages);
        }

        public async Task<ChatMessageDto> CreateMessageAsync(CreateChatMessageDto dto, string? originClientId, Guid userId, string userPseudo)
        {
            if (string.IsNullOrWhiteSpace(dto.Content))
                throw new AppException("Le contenu du message ne peut pas être vide.", 400);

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

                try
                {
                    var roll = _dice.Roll(formula);
                    message.MessageType = 1;
                    message.Content = roll.Formula;
                    message.DiceFormula = roll.Formula;
                    message.DiceTotal = roll.Total;
                    message.DiceDetails = roll.DetailsJson;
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

            await _chatRepository.DeleteAsync(message);

            await _realtime.BroadcastMessageDeleted(message.CampaignId.ToString(), id.ToString(), originClientId ?? string.Empty);
        }
    }
}
