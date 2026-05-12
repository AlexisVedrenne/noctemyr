using AutoMapper;
using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Map;
using Noctaris.Entities;

namespace Noctaris.Mappers
{
    public class MapProfile: Profile
    {
        public MapProfile()
        {
            CreateMap<MapDto, Map>().ReverseMap();

            CreateMap<MapStageDto, MapStage>().ReverseMap();
            CreateMap<MapStageTokenDto, MapStage>().ReverseMap();

            CreateMap<TokenDto, Token>().ReverseMap();

            CreateMap<StagePortal, StagePortalDto>().ReverseMap();

            CreateMap<Wall, WallDto>().ReverseMap();

            CreateMap<LightSource, LightSourceDto>().ReverseMap();

            CreateMap<ConditionDefinition, ConditionDefinitionDto>().ReverseMap();
            CreateMap<TokenCondition, TokenConditionDto>().ReverseMap();
        }

    }
}
