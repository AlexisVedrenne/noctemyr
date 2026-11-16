using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.ChatService;
using System.Security.Claims;

[ApiController]
[Route("api/chat")]
public class ChatController : ControllerBase
{
    private readonly IChatService _chatService;

    public ChatController(IChatService chatService)
    {
        _chatService = chatService;
    }

    [HttpGet("campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetByCampaign([FromRoute] Guid campaignId)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim))
            return Unauthorized(new { message = "Token invalide." });
        var userId = Guid.Parse(userIdClaim);
        var messages = await _chatService.FetchByCampaignAsync(campaignId, userId);
        return Ok(messages);
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromBody] CreateChatMessageDto dto)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim))
            return Unauthorized(new { message = "Token invalide." });

        var userId = Guid.Parse(userIdClaim);
        var userPseudo = User.FindFirst(ClaimTypes.Name)?.Value ?? "Inconnu";
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var result = await _chatService.CreateMessageAsync(dto, originClientId, userId, userPseudo);
        return Ok(new { dto = result, message = "Message envoyé." });
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> Delete([FromRoute] Guid id)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim))
            return Unauthorized(new { message = "Token invalide." });

        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _chatService.DeleteMessageAsync(id, Guid.Parse(userIdClaim), originClientId);
        return Ok(new { message = "Message supprimé." });
    }
}
