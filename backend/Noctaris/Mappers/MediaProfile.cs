using AutoMapper;
using Noctaris.DTOs.Media;
using Noctaris.Entities;

namespace Noctaris.Mappers
{
    public class MediaProfile : Profile
    {
        public MediaProfile()
        {
            CreateMap<MediaFolderDto, MediaFolder>().ReverseMap();

            CreateMap<MediaFileDto, MediaFile>().ReverseMap();

        }

    }
}
