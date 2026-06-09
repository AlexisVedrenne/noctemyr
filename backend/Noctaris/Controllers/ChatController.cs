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
        try
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide." });
            var userId = Guid.Parse(userIdClaim);
            var messages = await _chatService.FetchByCampaignAsync(campaignId, userId);
            return Ok(messages);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la récupération des messages : {ex.Message}" });
        }
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromBody] CreateChatMessageDto dto)
    {
        try
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide." });

            var userId = Guid.Parse(userIdClaim);
            var userPseudo = User.FindFirst(ClaimTypes.Name)?.Value ?? "Inconnu";
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _chatService.CreateMessageAsync(dto, originClientId, userId, userPseudo);
            return Ok(new { dto = result, message = "Message envoyé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de l'envoi du message : {ex.Message}" });
        }
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> Delete([FromRoute] Guid id)
    {
        try
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide." });

            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            await _chatService.DeleteMessageAsync(id, Guid.Parse(userIdClaim), originClientId);
            return Ok(new { message = "Message supprimé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la suppression : {ex.Message}" });
        }
    }
}
