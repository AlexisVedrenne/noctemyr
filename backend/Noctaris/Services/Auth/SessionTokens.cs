using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Noctaris.Entities;

namespace Noctaris.Services.Auth
{
    /// <summary>Signs the session of an account (JWT). The account must be loaded with its roles.</summary>
    public sealed class SessionTokens
    {
        private readonly IConfiguration _config;

        public SessionTokens(IConfiguration config) => _config = config;

        public string Issue(User user, TimeSpan lifetime, params Claim[] extra)
        {
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new(ClaimTypes.Name, user.Pseudo),
                new(ClaimTypes.Email, user.Email ?? ""),
            };
            claims.AddRange(user.Roles.Where(r => !string.IsNullOrWhiteSpace(r.Name)).Select(r => new Claim(ClaimTypes.Role, r.Name)));
            claims.AddRange(extra);

            var handler = new JwtSecurityTokenHandler();
            return handler.WriteToken(handler.CreateToken(new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(claims),
                Issuer = "Noctaris",
                Audience = "NoctarisAPI",
                Expires = DateTime.UtcNow.Add(lifetime),
                SigningCredentials = new SigningCredentials(
                    new SymmetricSecurityKey(Encoding.ASCII.GetBytes(_config["JwtKey"]!)), SecurityAlgorithms.HmacSha256Signature),
            }));
        }
    }
}
