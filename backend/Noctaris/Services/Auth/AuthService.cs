using AutoMapper;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using Noctaris.DTOs.Auth;
using Noctaris.DTOs.User;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.RoleRepo;
using Noctaris.Repositories.UserRepo;
using System.Security.Claims;
using System.Text;

namespace Noctaris.Services.Auth
{
    public class AuthService:IAuthService
    {
        private readonly IUserRepository _userRepository;
        private readonly IRoleRepository _roleRepository;
        private readonly IConfiguration _config;
        private readonly IMapper _mapper;

        public AuthService(IUserRepository userRepository, IRoleRepository roleRepository, IConfiguration config, IMapper mapper)
        {
            _userRepository = userRepository;
            _roleRepository = roleRepository;
            _config = config;
            _mapper = mapper;
        }

        public async Task Register(RegisterDto dto)
        {
            try
            {
                if (await _userRepository.GetByPseudoAsync(dto.Pseudo) != null)
                {
                    throw new AppException("Nom d'utilisateur déjà pris");
                }


                if (await _userRepository.GetByEmailAsync(dto.Email) != null)
                {
                    throw new AppException("Email d'utilisateur déjà pris");
                }


                if (dto.Roles.Count == 0)
                {
                    throw new AppException("Aucun rôles est fourni.");
                }

                var user = new User
                {
                    Pseudo = dto.Pseudo,
                    Email = dto.Email,
                    FirstName = dto.FirstName,
                    LastName = dto.LastName,
                };

                // Hash du mot de passe
                var hasher = new PasswordHasher<User>();
                user.Password = hasher.HashPassword(user, dto.Password);

                // --- Association des rôles ---
                if (dto.Roles != null && dto.Roles.Any())
                {
                    // Récupère les rôles depuis la DB selon les IDs
                    var roleIds = dto.Roles?.Select(r => r.Id).ToList() ?? new List<Guid>();
                    var roles = await _roleRepository.GetAllRolesByIdAsync(roleIds);
                    if (roles.Count > 0)
                    {
                        user.Roles = roles;
                    }
                    else
                    {
                        throw new AppException("Aucun rôles n'a été trouvé.");
                    }
                }
                await _userRepository.AddUserAsync(user);
            }
            catch (AppException)
            {
               
                throw;
            }
            catch (Exception e)
            {
                throw new Exception("Impossible de créer un compte",e);
            }

        }

        public async Task<object> Login(LoginDto dto)
        {
            try
            {
                var user = await _userRepository.GetByPseudoAsync(dto.Pseudo);
                if (user == null)
                {
                    throw new AppException("Pseudo ou mot de passe incorrect");
                }


                var hasher = new PasswordHasher<User>();
                var result = hasher.VerifyHashedPassword(user, user.Password, dto.Password);
                if (result != PasswordVerificationResult.Success)
                {
                    throw new AppException("Pseudo ou mot de passe incorrect");
                }
                   
                // Création de la liste de claims
                var claims = new List<Claim>
                {
                    new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                    new Claim(ClaimTypes.Name, user.Pseudo),
                    new Claim(ClaimTypes.Email, user.Email ?? "")
                };

                // Ajout d’un claim par rôle (clé ici)
                if (user.Roles != null)
                {
                    foreach (var role in user.Roles)
                    {
                        if (!string.IsNullOrWhiteSpace(role.Name))
                            claims.Add(new Claim(ClaimTypes.Role, role.Name));
                    }
                }

                // Génération du token JWT
                var key = Encoding.ASCII.GetBytes(_config["JwtKey"]);
                var tokenDescriptor = new SecurityTokenDescriptor
                {
                    Subject = new ClaimsIdentity(claims),
                    Expires = DateTime.UtcNow.AddHours(8),
                    SigningCredentials = new SigningCredentials(
                        new SymmetricSecurityKey(key),
                        SecurityAlgorithms.HmacSha256Signature
                    )
                };

                var tokenHandler = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler();
                var token = tokenHandler.CreateToken(tokenDescriptor);
                var tokenString = tokenHandler.WriteToken(token);

                // Mapping de l'entité User vers UserDto
                var userDto = _mapper.Map<UserDto>(user);

                return new
                {
                    message = "Connexion réussie.",
                    token = tokenString,
                    user = userDto
                };

            }
            catch (AppException)
            {
           
                throw;
            }
            catch (Exception e)
            {
                throw new Exception("Impossible de se connecter", e);
            }
        }
    }
}
