namespace Noctaris.Services.Demo
{
    public static class DemoRegistration
    {
        /// <summary>Demo instance. Registered everywhere (NotInDemo reads the options), idle unless Demo:Enabled.</summary>
        public static IServiceCollection AddDemo(this IServiceCollection services)
        {
            services.AddSingleton<DemoOptions>();
            services.AddSingleton<DemoTables>();
            services.AddSingleton<DemoLimits>();
            services.AddScoped<IDemoService, DemoService>();
            services.AddHostedService<DemoCleanup>();
            return services;
        }

        /// <summary>After the authentication: the limits are per account.</summary>
        public static void UseDemoLimits(this WebApplication app)
        {
            if (!app.Services.GetRequiredService<DemoOptions>().Enabled) return;
            var limits = app.Services.GetRequiredService<DemoLimits>();
            app.Use((http, next) =>
            {
                limits.Check(http);
                return next(http);
            });
        }
    }
}
