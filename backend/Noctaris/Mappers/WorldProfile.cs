using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;

namespace Noctaris.Mappers
{
    public class WorldProfile :Profile
    {
        public WorldProfile()
        {
            CreateMap<CampaignDto, Campaign>().ReverseMap();

            CreateMap<CampaignUserRoleDto, CampaignUserRole>().ReverseMap();

            CreateMap<CharacterDto, Character>().ReverseMap();
            CreateMap<CharacterTokenDto, Character>().ReverseMap();
            CreateMap<CharacterVisionConfigDto, Character>().ReverseMap();
            CreateMap<CharacterTypeDto, CharacterType>().ReverseMap();

            CreateMap<ChatMessageDto, ChatMessage>().ReverseMap();

            CreateMap<WorldDto, World>().ReverseMap();
        }
    }
}
