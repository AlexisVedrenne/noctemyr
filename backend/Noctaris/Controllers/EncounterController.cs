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
            var userId = GetUserId();
            var result = await _encounterService.GetByCampaignAsync(campaignId, userId);
            return Ok(result);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromRoute] Guid campaignId, [FromBody] CreateEncounterTemplateDto dto)
        {
            var userId = GetUserId();
            var result = await _encounterService.CreateAsync(campaignId, userId, dto);
            return StatusCode(201, result);
        }

        [HttpPut("{templateId}")]
        public async Task<IActionResult> Update([FromRoute] Guid campaignId, [FromRoute] Guid templateId, [FromBody] CreateEncounterTemplateDto dto)
        {
            var userId = GetUserId();
            var result = await _encounterService.UpdateAsync(campaignId, templateId, userId, dto);
            return Ok(result);
        }

        [HttpDelete("{templateId}")]
        public async Task<IActionResult> Delete([FromRoute] Guid campaignId, [FromRoute] Guid templateId)
        {
            var userId = GetUserId();
            await _encounterService.DeleteAsync(campaignId, templateId, userId);
            return NoContent();
        }

        [HttpPost("{templateId}/spawn")]
        public async Task<IActionResult> Spawn([FromRoute] Guid campaignId, [FromRoute] Guid templateId, [FromBody] SpawnEncounterDto dto)
        {
            var userId = GetUserId();
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            var result = await _encounterService.SpawnAsync(campaignId, templateId, userId, dto, clientId);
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
