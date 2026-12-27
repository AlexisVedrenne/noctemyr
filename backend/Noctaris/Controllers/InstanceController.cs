using Microsoft.AspNetCore.Mvc;

/// <summary>What anyone may know about this instance: the legal pages of whoever runs it (LEGAL_URL, PRIVACY_URL).</summary>
[ApiController]
[Route("api/instance")]
public class InstanceController : ControllerBase
{
    private readonly IConfiguration _config;

    public InstanceController(IConfiguration config)
    {
        _config = config;
    }

    /// <summary>Null when not set: a private instance needs none, and never points to the pages of another one.</summary>
    [HttpGet("links")]
    public IActionResult Links() => Ok(new
    {
        legal = new { en = Link("LegalUrl"), fr = Link("LegalUrlFr") ?? Link("LegalUrl") },
        privacy = new { en = Link("PrivacyUrl"), fr = Link("PrivacyUrlFr") ?? Link("PrivacyUrl") },
    });

    private string? Link(string name) =>
        Uri.TryCreate(_config[$"Instance:{name}"], UriKind.Absolute, out var uri) && uri.Scheme is "https" or "http" ? uri.ToString() : null;
}
