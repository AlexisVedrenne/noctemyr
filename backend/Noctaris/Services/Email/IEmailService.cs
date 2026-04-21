namespace Noctaris.Services.Email
{
    public interface IEmailService
    {
        Task SendAsync(string toEmail, string toName, string subject, string templateName, Dictionary<string, string> datas);
    }
}
