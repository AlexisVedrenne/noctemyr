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
                .ForMember(d => d.Status, o => o.MapFrom(s => s.Status.ToString()))
                .ForMember(d => d.Players, o => o.MapFrom(s => s.CampaignUserRoles));
            CreateMap<CampaignDto, Campaign>()
                .ForMember(d => d.Status, o => o.MapFrom(s => ParseCampaignStatus(s.Status)))
                .ForMember(d => d.CampaignUserRoles, o => o.Ignore());

            CreateMap<CampaignUserRole, CampaignPlayerDto>()
                .ForMember(d => d.Id, o => o.MapFrom(s => s.User.Id))
                .ForMember(d => d.Pseudo, o => o.MapFrom(s => s.User.Pseudo))
                .ForMember(d => d.FirstName, o => o.MapFrom(s => s.User.FirstName))
                .ForMember(d => d.LastName, o => o.MapFrom(s => s.User.LastName))
                .ForMember(d => d.Picture, o => o.MapFrom(s => s.User.Picture))
                .ForMember(d => d.CampaignRole, o => o.MapFrom(s => s.Name.ToString()));

            CreateMap<CharacterDto, Character>()
                .ForMember(c => c.TokensShareSheet, o => o.MapFrom(d => d.TokensShareSheet ?? true))
                .ForMember(c => c.TokensShareInventory, o => o.MapFrom(d => d.TokensShareInventory ?? true))
                .ReverseMap();
            CreateMap<CharacterTokenDto, Character>()
                .ForMember(c => c.TokensShareSheet, o => o.MapFrom(d => d.TokensShareSheet ?? true))
                .ForMember(c => c.TokensShareInventory, o => o.MapFrom(d => d.TokensShareInventory ?? true))
                .ReverseMap();
            CreateMap<CharacterVisionConfigDto, Character>().ReverseMap();
            CreateMap<CharacterTypeDto, CharacterType>().ReverseMap();
            CreateMap<CharacterFolderDto, CharacterFolder>().ReverseMap();

            CreateMap<ChatMessage, ChatMessageDto>()
                .ForMember(d => d.SenderUserId, opt => opt.MapFrom(s => s.UserId));
            CreateMap<ChatMessageDto, ChatMessage>()
                .ForMember(d => d.UserId, opt => opt.MapFrom(s => s.SenderUserId));

            CreateMap<JournalEntryDto, JournalEntry>().ReverseMap();

            CreateMap<WorldDto, World>().ReverseMap();
        }
    }
}
