using Noctaris.Repositories.SightRepo;
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.Sight
{
    public static class SightRegistration
    {
        /// <summary>What a player gets of a game: their view of the characters, and the tokens in sight only.</summary>
        public static void AddPlayersSight(this IServiceCollection services)
        {
            services.AddScoped<PlayersViews>();
            services.AddSingleton<StageSightState>();
            services.AddScoped<ISightRepository, SightRepository>();
            services.AddScoped<StageSight>();
        }
    }
}
