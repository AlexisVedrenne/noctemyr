namespace Noctaris.Services.Demo
{
    public static class DemoRegistration
    {
        /// <summary>Demo instance. Registered everywhere (NotInDemo reads the options), idle unless Demo:Enabled.</summary>
        public static IServiceCollection AddDemo(this IServiceCollection services)
        {
            services.AddSingleton<DemoOptions>();
            services.AddSingleton<DemoTables>();
            services.AddScoped<IDemoService, DemoService>();
            services.AddHostedService<DemoCleanup>();
            return services;
        }
    }
}
