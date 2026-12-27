using Noctaris.Repositories.UserRepo;
using Noctaris.Services.Admin;

namespace Noctaris.Services.Demo
{
    /// <summary>
    /// Deletes the tables whose time is up or that were left, with their accounts, campaigns and files. Also the demo accounts no table
    /// knows: all of them after a restart, later those of a preparation that failed halfway.
    /// </summary>
    public sealed class DemoCleanup : BackgroundService
    {
        private static readonly TimeSpan Every = TimeSpan.FromSeconds(30);
        private static readonly TimeSpan PreparationTime = TimeSpan.FromMinutes(15);
        private readonly DemoOptions _options;
        private readonly DemoTables _tables;
        private readonly DemoLimits _limits;
        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<DemoCleanup> _logger;

        public DemoCleanup(DemoOptions options, DemoTables tables, DemoLimits limits, IServiceScopeFactory scopes, ILogger<DemoCleanup> logger)
        {
            _options = options;
            _tables = tables;
            _limits = limits;
            _scopes = scopes;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stopping)
        {
            if (!_options.Enabled) return;
            _logger.LogWarning("Demo mode: visitors get a temporary table, uploads and invitations are refused.");
            var startedAt = DateTime.UtcNow;
            await RunAsync(() => DeleteUnknownAsync(startedAt));

            using var timer = new PeriodicTimer(Every);
            try
            {
                while (await timer.WaitForNextTickAsync(stopping))
                {
                    await RunAsync(async () =>
                    {
                        foreach (var table in _tables.TakeExpired(DateTime.UtcNow))
                        {
                            await DeleteAsync(table.AccountIds);
                            _limits.Forget(table.AccountIds);
                        }
                    });
                    await RunAsync(() => DeleteUnknownAsync(DateTime.UtcNow - PreparationTime));
                }
            }
            catch (OperationCanceledException) { /* the server stops */ }
        }

        private async Task DeleteUnknownAsync(DateTime createdBefore)
        {
            List<Guid> accounts;
            using (var scope = _scopes.CreateScope())
                accounts = await scope.ServiceProvider.GetRequiredService<IUserRepository>()
                    .GetIdsByEmailDomainAsync(DemoOptions.EmailDomain, createdBefore);
            // Read after the accounts: a table added meanwhile is then known.
            var known = _tables.KnownAccounts();
            await DeleteAsync(accounts.Where(id => !known.Contains(id)));
        }

        /// <summary>One scope per account: a failure on one does not keep the others. What is left is tried again as unknown.</summary>
        private async Task DeleteAsync(IEnumerable<Guid> accounts)
        {
            foreach (var id in accounts)
                await RunAsync(async () =>
                {
                    using var scope = _scopes.CreateScope();
                    await scope.ServiceProvider.GetRequiredService<IAdminService>().DeleteUser(Guid.Empty, id);
                });
        }

        private async Task RunAsync(Func<Task> work)
        {
            try { await work(); }
            catch (Exception e) { _logger.LogError(e, "Demo cleanup failed; tried again later."); }
        }
    }
}
