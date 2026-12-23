using Noctaris.Repositories.MediaRepo;
using Noctaris.Services.MediaService;

namespace Noctaris.Services.Storage
{
    public static class StorageRegistration
    {
        /// <summary>Space per account, reserve of the disk, media deleted with what they belong to.</summary>
        public static IServiceCollection AddStorage(this IServiceCollection services)
        {
            services.AddSingleton<IDiskSpace, DiskSpace>();
            services.AddScoped<IStorageRepository, StorageRepository>();
            services.AddScoped<IAccountStorage, AccountStorage>();
            services.AddScoped<IMediaCleanupRepository, MediaCleanupRepository>();
            services.AddScoped<IMediaCleanup, MediaCleanup>();
            return services;
        }
    }
}
