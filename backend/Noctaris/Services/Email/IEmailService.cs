namespace Noctaris.Services.Email
{
    public interface IEmailService
    {
        /// <summary>False when no SMTP server is set (self-hosting without mail): nothing can be sent.</summary>
        bool IsConfigured { get; }
        Task SendAsync(string toEmail, string toName, string subject, string templateName, Dictionary<string, string> datas);
    }
}
