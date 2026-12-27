namespace Noctaris.Services.Auth
{
    public static class AuthRegistration
    {
        /// <summary>Signing in, first run, invitations and open registration.</summary>
        public static IServiceCollection AddAccounts(this IServiceCollection services)
        {
            services.AddSingleton<IBootstrapToken, BootstrapToken>();
            services.AddSingleton<SessionTokens>();
            services.AddScoped<IAuthService, AuthService>();
            services.AddScoped<IAccountInvitationService, AccountInvitationService>();
            return services;
        }
    }
}
