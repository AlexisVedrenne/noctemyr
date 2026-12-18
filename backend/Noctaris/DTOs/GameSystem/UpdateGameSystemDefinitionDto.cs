namespace Noctaris.DTOs.GameSystem
{
    /// <summary>PUT /gamesystems/{id}: offered or not, deprecated. The order has its own route.</summary>
    public class UpdateGameSystemDefinitionDto
    {
        public bool IsVisible { get; set; }
        public bool IsDeprecated { get; set; }
    }
}
