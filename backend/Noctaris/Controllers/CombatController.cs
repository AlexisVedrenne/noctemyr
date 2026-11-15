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
        private readonly ICampaignAccessService _access;

        public CombatController(ICombatService combatService, ICampaignAccessService access)
        {
            _combatService = combatService;
            _access = access;
        }

        [HttpGet]
        public async Task<IActionResult> GetActive([FromRoute] Guid campaignId)
        {
            try
            {
                if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
                    return Unauthorized();
                await _access.EnsureMemberAsync(campaignId, userId);
                var result = await _combatService.GetActiveSessionAsync(campaignId);
                if (result is null) return NoContent();
                return Ok(result);
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpPost]
        public async Task<IActionResult> StartSession([FromRoute] Guid campaignId, [FromBody] CreateCombatSessionDto dto)
        {
            try
            {
                var userId = GetUserId();
                var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
                var result = await _combatService.StartSessionAsync(campaignId, userId, dto, clientId);
                return StatusCode(201, result);
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpDelete("{sessionId}")]
        public async Task<IActionResult> EndSession([FromRoute] Guid campaignId, [FromRoute] Guid sessionId)
        {
            try
            {
                var userId = GetUserId();
                var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
                await _combatService.EndSessionAsync(sessionId, userId, clientId);
                return NoContent();
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpPost("{sessionId}/participants")]
        public async Task<IActionResult> AddParticipant([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromBody] AddCombatParticipantDto dto)
        {
            try
            {
                var userId = GetUserId();
                var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
                var result = await _combatService.AddParticipantAsync(sessionId, userId, dto, clientId);
                return StatusCode(201, result);
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpPut("{sessionId}/participants/{participantId}")]
        public async Task<IActionResult> UpdateParticipant([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromRoute] Guid participantId, [FromBody] UpdateCombatParticipantDto dto)
        {
            try
            {
                var userId = GetUserId();
                var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
                var result = await _combatService.UpdateParticipantAsync(sessionId, participantId, userId, dto, clientId);
                return Ok(result);
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpDelete("{sessionId}/participants/{participantId}")]
        public async Task<IActionResult> RemoveParticipant([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromRoute] Guid participantId)
        {
            try
            {
                var userId = GetUserId();
                var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
                await _combatService.RemoveParticipantAsync(sessionId, participantId, userId, clientId);
                return NoContent();
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpPost("{sessionId}/join")]
        public async Task<IActionResult> JoinWithToken([FromRoute] Guid campaignId, [FromRoute] Guid sessionId, [FromBody] JoinCombatDto dto)
        {
            try
            {
                var userId = GetUserId();
                var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
                var result = await _combatService.JoinWithTokenAsync(sessionId, userId, dto, clientId);
                return Ok(result);
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpPost("{sessionId}/next-turn")]
        public async Task<IActionResult> AdvanceTurn([FromRoute] Guid campaignId, [FromRoute] Guid sessionId)
        {
            try
            {
                var userId = GetUserId();
                var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
                var result = await _combatService.AdvanceTurnAsync(sessionId, userId, clientId);
                return Ok(result);
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        private Guid GetUserId()
        {
            var claim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(claim)) throw new AppException("Unauthorized", 401);
            return Guid.Parse(claim);
        }
    }
}
