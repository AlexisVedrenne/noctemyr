using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;

namespace Noctaris.Helpers
{
    [AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter)]
    public class StrongPasswordAttribute : ValidationAttribute
    {
        public StrongPasswordAttribute()
            : base("Le mot de passe doit contenir au moins 12 caractères, une majuscule, un chiffre et un caractère spécial.")
        {
        }

        public override bool IsValid(object? value)
        {
            if (value is not string password) return false;
            return password.Length >= 12
                && Regex.IsMatch(password, @"[A-Z]")
                && Regex.IsMatch(password, @"[0-9]")
                && Regex.IsMatch(password, @"[!@#$%^&*()\-_=+\[\]{}|;:',.<>?/\\]");
        }
    }
}
