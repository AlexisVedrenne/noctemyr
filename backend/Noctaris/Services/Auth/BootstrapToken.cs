using System.Security.Cryptography;
using System.Text;

namespace Noctaris.Services.Auth
{
    /// <summary>
    /// One-time token required to create the first account (SuperAdmin) of a fresh instance.
    /// Without it, anyone reaching the API before the owner could take the instance.
    /// The token is <c>Bootstrap:Token</c> from the configuration (env <c>Bootstrap__Token</c>,
    /// <c>BOOTSTRAP_TOKEN</c> in Docker) when set, otherwise a random one written to the logs
    /// with the link to the first-run page. It lives in memory only: a restart draws a new one.
    /// </summary>
    public interface IBootstrapToken
    {
        /// <summary>Makes sure a token exists (and is logged) while the instance has no account.</summary>
        void Ensure();
        bool Matches(string? token);
        /// <summary>Forgets the token once the first account exists.</summary>
        void Consume();
    }

    public sealed class BootstrapToken : IBootstrapToken
    {
        private readonly IConfiguration _config;
        private readonly ILogger<BootstrapToken> _logger;
        private readonly object _lock = new();
        private string? _token;

        public BootstrapToken(IConfiguration config, ILogger<BootstrapToken> logger)
        {
            _config = config;
            _logger = logger;
        }

        public void Ensure()
        {
            lock (_lock)
            {
                if (_token != null) return;
                var configured = _config["Bootstrap:Token"];
                var frontend = (_config["FrontendUrl"] ?? "http://localhost:9000/#").TrimEnd('/');
                if (!string.IsNullOrWhiteSpace(configured))
                {
                    _token = configured.Trim();
                    _logger.LogWarning(
                        "No account yet. Create the administrator at {Url}/setup with the token set in Bootstrap:Token (BOOTSTRAP_TOKEN).",
                        frontend);
                    return;
                }
                _token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(24))
                    .Replace('+', '-').Replace('/', '_').TrimEnd('=');
                _logger.LogWarning(
                    "No account yet. Create the administrator at {Url}/setup?token={Token} (first-run token: {Token2}, valid until the first account is created or the server restarts).",
                    frontend, _token, _token);
            }
        }

        public bool Matches(string? token)
        {
            string? expected;
            lock (_lock) expected = _token;
            if (expected == null || string.IsNullOrEmpty(token)) return false;
            var a = Encoding.UTF8.GetBytes(expected);
            var b = Encoding.UTF8.GetBytes(token.Trim());
            return a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
        }

        public void Consume()
        {
            lock (_lock) _token = null;
        }
    }
}
