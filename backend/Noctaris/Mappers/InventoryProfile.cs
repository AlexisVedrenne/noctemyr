using AutoMapper;
using Noctaris.DTOs.Inventory;
using Noctaris.Entities;

namespace Noctaris.Mappers
{
    public class InventoryProfile : Profile
    {
        public InventoryProfile()
        {
            CreateMap<InventoryItem, InventoryItemDto>();
        }
    }
}
