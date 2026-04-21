using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;

namespace Noctaris.Mappers
{
    public class WorldProfile : Profile
    {
        private static CampaignStatus ParseCampaignStatus(string? s)
        {
            if (Enum.TryParse<CampaignStatus>(s, out var result)) return result;
            return CampaignStatus.Preparation;
        }

        public WorldProfile()
        {
            CreateMap<Campaign, CampaignDto>()
                .ForMember(d => d.Status, o => o.MapFrom(s => s.Status.ToString()));
            CreateMap<CampaignDto, Campaign>()
                .ForMember(d => d.Status, o => o.MapFrom(s => ParseCampaignStatus(s.Status)));

            CreateMap<CampaignUserRoleDto, CampaignUserRole>().ReverseMap();

            CreateMap<CharacterDto, Character>().ReverseMap();
            CreateMap<CharacterTokenDto, Character>().ReverseMap();
            CreateMap<CharacterVisionConfigDto, Character>().ReverseMap();
            CreateMap<CharacterTypeDto, CharacterType>().ReverseMap();

            CreateMap<ChatMessageDto, ChatMessage>().ReverseMap();

            CreateMap<JournalEntryDto, JournalEntry>().ReverseMap();

            CreateMap<WorldDto, World>().ReverseMap();
        }
    }
}
