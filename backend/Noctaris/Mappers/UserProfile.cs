using AutoMapper;
using Noctaris.DTOs.User;
using Noctaris.Entities;

public class UserProfile : Profile
{
    public UserProfile()
    {
        // Mapping DTO -> Entité
        CreateMap<UserDto, User>().ReverseMap();

        CreateMap<OwnerDto, User>().ReverseMap();

        CreateMap<Role, RoleDto>().ReverseMap();
    }
}
