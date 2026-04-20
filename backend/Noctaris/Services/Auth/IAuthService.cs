using Noctaris.DTOs.Auth;

namespace Noctaris.Services.Auth
{
    public interface IAuthService
    {
        Task Register(RegisterDto register);
        Task<Object> Login(LoginDto login);
    }
}
