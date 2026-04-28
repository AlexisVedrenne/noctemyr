using AutoMapper;
using Noctaris.DTOs.Encounter;
using Noctaris.Entities;

namespace Noctaris.Mappers
{
    public class EncounterProfile : Profile
    {
        public EncounterProfile()
        {
            CreateMap<EncounterTemplate, EncounterTemplateDto>()
                .ForMember(d => d.Entries, o => o.MapFrom(s => s.Entries));

            CreateMap<EncounterTemplateEntry, EncounterTemplateEntryDto>()
                .ForMember(d => d.CharacterName, o => o.MapFrom(s => s.Character.Name));
        }
    }
}
