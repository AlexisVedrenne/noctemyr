using System.Security.Cryptography;

namespace Noctaris.Helpers
{
    /// <summary>
    /// What a self-hosted instance (Docker) needs at startup without the person filling anything in:
    /// the JWT signing key drawn once and kept in the data folder, and a refusal to start a public
    /// instance with the default database password.
    /// </summary>
    public static class SelfHosting
    {
        /// <summary>The configured key, else the one kept in {dataDir}/jwt.key, else a new one written there.</summary>
        public static string JwtKey(IConfiguration config, string dataDir)
        {
            var configured = config["JwtKey"];
            if (!string.IsNullOrWhiteSpace(configured)) return configured;
            var path = Path.Combine(dataDir, "jwt.key");
            if (File.Exists(path))
            {
                var kept = File.ReadAllText(path).Trim();
                if (kept.Length >= 32) return kept;
            }
            Directory.CreateDirectory(dataDir);
            var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
            File.WriteAllText(path, key);
            Console.WriteLine($"JwtKey not set: a new signing key was written to {path} (keep this folder in a volume).");
            return key;
        }

        /// <summary>
        /// Address of the instance under Docker: Deploy:PublicUrl, else https://Deploy:Domain, else
        /// http://localhost:Deploy:Port. Sets FrontendUrl (links in mails and logs, hash router) and the CORS
        /// origin. Outside Docker none is set: appsettings keep theirs.
        /// </summary>
        public static void ApplyPublicUrl(IConfiguration config)
        {
            var url = config["Deploy:PublicUrl"];
            if (string.IsNullOrWhiteSpace(url) && !string.IsNullOrWhiteSpace(config["Deploy:Domain"])) url = $"https://{config["Deploy:Domain"]!.Trim()}";
            if (string.IsNullOrWhiteSpace(url) && !string.IsNullOrWhiteSpace(config["Deploy:Port"])) url = $"http://localhost:{config["Deploy:Port"]!.Trim()}";
            if (string.IsNullOrWhiteSpace(url)) return;
            url = url.Trim().TrimEnd('/');
            config["FrontendUrl"] = $"{url}/#";
            config["Cors:AllowedOrigins"] = url;
        }

        /// <summary>
        /// docker-compose passes Deploy:Domain (public instance behind Caddy) and Deploy:DbPasswordSet ("yes" when
        /// POSTGRES_PASSWORD is given). A public instance on the default password is refused. Outside Docker
        /// neither is set: nothing is checked.
        /// </summary>
        public static void EnsureSafeDeployment(IConfiguration config)
        {
            var domain = config["Deploy:Domain"];
            if (string.IsNullOrWhiteSpace(domain)) return;
            if (!string.Equals(config["Deploy:DbPasswordSet"], "yes", StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException(
                    $"DOMAIN is set ({domain}) but POSTGRES_PASSWORD is not: set a strong database password in .env before putting the instance online.");
        }
    }
}
