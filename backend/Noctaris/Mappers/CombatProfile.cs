using AutoMapper;
using Noctaris.DTOs.Combat;
using Noctaris.Entities;

namespace Noctaris.Mappers
{
    public class CombatProfile : Profile
    {
        public CombatProfile()
        {
            CreateMap<CombatSession, CombatSessionDto>()
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToString()))
                .ForMember(dest => dest.Participants, opt => opt.MapFrom(src => src.Participants.OrderBy(p => p.Order)));

            CreateMap<CombatParticipant, CombatParticipantDto>();
        }
    }
}
