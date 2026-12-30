using Noctaris.Repositories.CharacterNoteRepo;
using Noctaris.Repositories.QuickActionRepo;
using Noctaris.Services.CharacterNote;
using Noctaris.Services.QuickAction;

namespace Noctaris.Services.CharacterService
{
    public static class CharacterExtrasRegistration
    {
        /// <summary>What users add around a character: notes, shortcuts.</summary>
        public static IServiceCollection AddCharacterExtras(this IServiceCollection services)
        {
            services.AddScoped<ICharacterNoteRepository, CharacterNoteRepository>();
            services.AddScoped<ICharacterNoteService, CharacterNoteService>();
            services.AddScoped<IQuickActionRepository, QuickActionRepository>();
            services.AddScoped<IQuickActionService, QuickActionService>();
            return services;
        }
    }
}
