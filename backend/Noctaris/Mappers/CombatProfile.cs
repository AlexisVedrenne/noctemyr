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
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToString()));

            CreateMap<CombatParticipant, CombatParticipantDto>();
        }
    }
}
