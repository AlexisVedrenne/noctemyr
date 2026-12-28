namespace Noctaris.Services.Email
{
    /// <summary>Texts of a mail, as plain text: the template (EmailTemplates/Mjml/Mail.mjml) gives the looks and escapes them.</summary>
    public record MailContent
    {
        public required bool English { get; init; }
        public required string Subject { get; init; }
        /// <summary>Small line above the title.</summary>
        public required string Eyebrow { get; init; }
        public required string Title { get; init; }
        public required string Text { get; init; }
        /// <summary>Under the button: how long the link works, or what else to know.</summary>
        public required string Detail { get; init; }
        public required string Button { get; init; }
        public required string Link { get; init; }
        /// <summary>For someone who did not expect this mail.</summary>
        public required string Ignore { get; init; }
    }
}
