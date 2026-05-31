using AutoMapper;
using Noctaris.DTOs.Playlist;
using Noctaris.Entities;

namespace Noctaris.Mappers
{
    public class PlaylistProfile : Profile
    {
        public PlaylistProfile()
        {
            CreateMap<Playlist, PlaylistDto>().ReverseMap();
            CreateMap<PlaylistTrack, PlaylistTrackDto>().ReverseMap();
        }
    }
}
