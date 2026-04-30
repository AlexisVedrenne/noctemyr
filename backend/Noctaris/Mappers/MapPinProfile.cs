using AutoMapper;
using Noctaris.DTOs.MapPin;
using Noctaris.Entities;

namespace Noctaris.Mappers
{
    public class MapPinProfile : Profile
    {
        public MapPinProfile()
        {
            CreateMap<MapPin, MapPinDto>()
                .ForMember(dest => dest.AuthorPseudo, opt => opt.MapFrom(src => src.Author != null ? src.Author.Pseudo : null))
                .ForMember(dest => dest.PickedUpByCharacterName, opt => opt.MapFrom(src => src.PickedUpByCharacter != null ? src.PickedUpByCharacter.Name : null));

            CreateMap<CreateMapPinDto, MapPin>();
            CreateMap<UpdateMapPinDto, MapPin>();
        }
    }
}
