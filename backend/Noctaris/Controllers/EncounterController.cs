using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Encounter;
using Noctaris.Exceptions;
using Noctaris.Services.Encounter;
using System.Security.Claims;

namespace Noctaris.Controllers
{
    [ApiController]
    [Route("api/campaign/{campaignId}/encounter-templates")]
    [Authorize]
    public class EncounterController : ControllerBase
    {
        private readonly IEncounterService _encounterService;

        public EncounterController(IEncounterService encounterService)
        {
            _encounterService = encounterService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll([FromRoute] Guid campaignId)
        {
            try
            {
                var userId = GetUserId();
                var result = await _encounterService.GetByCampaignAsync(campaignId, userId);
                return Ok(result);
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromRoute] Guid campaignId, [FromBody] CreateEncounterTemplateDto dto)
        {
            try
            {
                var userId = GetUserId();
                var result = await _encounterService.CreateAsync(campaignId, userId, dto);
                return StatusCode(201, result);
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpPut("{templateId}")]
        public async Task<IActionResult> Update([FromRoute] Guid campaignId, [FromRoute] Guid templateId, [FromBody] CreateEncounterTemplateDto dto)
        {
            try
            {
                var userId = GetUserId();
                var result = await _encounterService.UpdateAsync(templateId, userId, dto);
                return Ok(result);
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpDelete("{templateId}")]
        public async Task<IActionResult> Delete([FromRoute] Guid campaignId, [FromRoute] Guid templateId)
        {
            try
            {
                var userId = GetUserId();
                await _encounterService.DeleteAsync(templateId, userId);
                return NoContent();
            }
            catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
            catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
        }

        [HttpPost("{templateId}/spawn")]
        public async Task<IActionResult> Spawn([FromRoute] Guid campaignId, [FromRoute] Guid templateId, [FromBody] SpawnEncounterDto dto)
        {
            try
            {
                var userId = GetUserId();
                var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
                var result = await _encounterService.SpawnAsync(templateId, userId, dto, clientId);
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
