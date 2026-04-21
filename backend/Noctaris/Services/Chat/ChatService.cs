using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.ChatRepo;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.ChatService
{
    public class ChatService : IChatService
    {
        private readonly IChatRepository _chatRepository;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;

        public ChatService(IChatRepository chatRepository, IMapper mapper, IRealtimeNotifier realtime)
        {
            _chatRepository = chatRepository;
            _mapper = mapper;
            _realtime = realtime;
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
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
                IsShow = true
            };

            var created = await _chatRepository.CreateAsync(message);
            var result = _mapper.Map<ChatMessageDto>(created);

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
