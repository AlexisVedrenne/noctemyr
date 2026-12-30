using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Combat;
using Noctaris.Exceptions;
using Noctaris.Services.Access;
using Noctaris.Services.Combat;
using System.Security.Claims;

namespace Noctaris.Controllers
{
    [ApiController]
    [Route("api/campaign/{campaignId}/combat")]
    [Authorize]
    public class CombatController : ControllerBase
    {
        private readonly ICombatService _combatService;
        private readonly ICombatHpService _hpService;
        private readonly ICampaignAccessService _access;

        public CombatController(ICombatService combatService, ICombatHpService hpService, ICampaignAccessService access)
        {
            _combatService = combatService;
            _hpService = hpService;
            _access = access;
        }

        [HttpGet]
        public async Task<IActionResult> GetActive([FromRoute] Guid campaignId)
        {
            if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
                return Unauthorized();
            await _access.EnsureMemberAsync(campaignId, userId);
            var result = await _combatService.GetActiveSessionAsync(campaignId, userId);
            if (result is null) return NoContent();
            return Ok(result);
        }

        [HttpPost]
        public async Task<IActionResult> StartSession([FromRoute] Guid campaignId, [FromBody] CreateCombatSessionDto dto)
        {
            var userId = GetUserId();
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            var pseudo = User.FindFirstValue(ClaimTypes.Name) ?? "Inconnu";
            var result = await _combatService.StartSessionAsync(campaignId, userId, pseudo, dto, clientId,
                Noctaris.Localization.MessageTranslator.WantsEnglish(Request));
            return StatusCode(201, result);
        }

        [HttpDelete("{sessionId}")]
        public async Task<IActionResult> EndSession([FromRoute] Guid campaignId, [FromRoute] Guid sessionId)
        {
            var userId = GetUserId();
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await _combatService.EndSessionAsync(campaignId, sessionId, userId, clientId);
            return NoContent();
        }

        [HttpPost("{sessionId}/participants")]
        public async Task<IActionResult> AddParticipant([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromBody] AddCombatParticipantDto dto)
        {
            var userId = GetUserId();
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            var result = await _combatService.AddParticipantAsync(campaignId, sessionId, userId, dto, clientId);
            return StatusCode(201, result);
        }

        [HttpPut("{sessionId}/participants/{participantId}")]
        public async Task<IActionResult> UpdateParticipant([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromRoute] Guid participantId, [FromBody] UpdateCombatParticipantDto dto)
        {
            var userId = GetUserId();
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            var result = await _combatService.UpdateParticipantAsync(campaignId, sessionId, participantId, userId, dto, clientId);
            return Ok(result);
        }

        [HttpDelete("{sessionId}/participants/{participantId}")]
        public async Task<IActionResult> RemoveParticipant([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromRoute] Guid participantId)
        {
            var userId = GetUserId();
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await _combatService.RemoveParticipantAsync(campaignId, sessionId, participantId, userId, clientId);
            return NoContent();
        }

        [HttpPost("{sessionId}/join")]
        public async Task<IActionResult> JoinWithToken([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromBody] JoinCombatDto dto)
        {
            var userId = GetUserId();
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            var pseudo = User.FindFirstValue(ClaimTypes.Name) ?? "Inconnu";
            var result = await _combatService.JoinWithTokenAsync(campaignId, sessionId, userId, pseudo, dto, clientId,
                Noctaris.Localization.MessageTranslator.WantsEnglish(Request));
            return Ok(result);
        }

        [HttpPut("{sessionId}/participants/order")]
        public async Task<IActionResult> ReorderParticipants([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromBody] ReorderCombatParticipantsDto dto)
        {
            var userId = GetUserId();
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            var result = await _combatService.ReorderParticipantsAsync(campaignId, sessionId, userId, dto, clientId);
            return Ok(result);
        }

        [HttpPost("{sessionId}/hp")]
        public async Task<IActionResult> ApplyHp([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromBody] ApplyCombatHpDto dto)
        {
            var userId = GetUserId();
            var pseudo = User.FindFirstValue(ClaimTypes.Name) ?? "Inconnu";
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            var result = await _hpService.ApplyHpAsync(campaignId, sessionId, userId, pseudo, dto, clientId,
                Noctaris.Localization.MessageTranslator.WantsEnglish(Request));
            return Ok(result);
        }

        [HttpPost("{sessionId}/next-turn")]
        public async Task<IActionResult> AdvanceTurn([FromRoute] Guid campaignId, [FromRoute] Guid sessionId)
        {
            var userId = GetUserId();
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            var result = await _combatService.AdvanceTurnAsync(campaignId, sessionId, userId, clientId);
            return Ok(result);
        }

        private Guid GetUserId()
        {
            var claim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(claim)) throw new AppException("Unauthorized", 401);
            return Guid.Parse(claim);
        }
    }
}
