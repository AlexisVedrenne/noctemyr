using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Services.MapService;
using System.Security.Claims;

[ApiController]
[Route("api/map")]
public class MapController : ControllerBase
{
    private readonly IMapService _mapService;
    public MapController(IMapService mapService)
    {
        _mapService = mapService;
    }

    [HttpGet("{campaignId}/all")]
    [Authorize]
    public async Task<IActionResult> GetAllMap([FromRoute]Guid campaignId)
    {
        try
        {

            var result = await _mapService.FetchAllMapFromCampaign(campaignId);
            return Ok(result);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }
    [HttpPost]
    [Authorize]
    public async Task<IActionResult> CreateMap([FromBody] MapDto mapDto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _mapService.CreateMapAsync(mapDto, originClientId);
            return Ok(new {message = "Scéne créer."});
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }
    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteMap([FromRoute] Guid id)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _mapService.DeleteMap(id, originClientId);
            return Ok(new { message = "Scéne supprimée." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }
    [HttpPost("stage/{idMap}")]
    [Authorize]
    public async Task<IActionResult> CreateMapStage([FromBody] MapStageDto mapStageDto, [FromRoute] Guid idMap)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _mapService.CreateMapStage(mapStageDto,idMap, originClientId);
            return Ok(new { message = "Carte créer." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }
    [HttpDelete("stage/{idMapStage}")]
    [Authorize]
    public async Task<IActionResult> DeleteMapStage([FromRoute] Guid idMapStage)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _mapService.DeleteMapStage(idMapStage, originClientId);
            return Ok(new { message = "Carte supprimer." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }
    [HttpPost("stage/{stageId}/activate")]
    [Authorize]
    public async Task<IActionResult> ActivateStage([FromRoute] Guid stageId)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            var dto = await _mapService.ActivateStage(stageId, originClientId);
            return Ok(dto);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de l'activation : {ex.Message}" });
        }
    }

    [HttpPut("save/config")]
    [Authorize]
    public async Task<IActionResult> SaveMapConfig([FromBody] MapDto mapDto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _mapService.SaveMapConfig(mapDto, originClientId);
            return Ok(new { message = "Scéne mise à jour." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }
    [HttpPut("stage/save/config")]
    [Authorize]
    public async Task<IActionResult> SaveMapStageConfig([FromBody] MapStageDto mpaStageDto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _mapService.SaveMapStageConfig(mpaStageDto, originClientId);
            return Ok(new { message = "Carte mise à jour." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }

    [HttpPost("stage/{stageId}/portals")]
    [Authorize]
    public async Task<IActionResult> CreatePortal([FromRoute] Guid stageId, [FromBody] StagePortalDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _mapService.CreatePortal(stageId, dto, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("stage/{stageId}/portals/{portalId}")]
    [Authorize]
    public async Task<IActionResult> UpdatePortal([FromRoute] Guid stageId, [FromRoute] Guid portalId, [FromBody] StagePortalDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _mapService.UpdatePortal(portalId, dto, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("stage/{stageId}/portals/{portalId}")]
    [Authorize]
    public async Task<IActionResult> DeletePortal([FromRoute] Guid stageId, [FromRoute] Guid portalId)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            await _mapService.DeletePortal(portalId, originClientId);
            return Ok(new { message = "Portail supprimé." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpGet("stage/{stageId}/walls")]
    [Authorize]
    public async Task<IActionResult> GetWalls([FromRoute] Guid stageId)
    {
        try
        {
            var result = await _mapService.GetWalls(stageId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("stage/{stageId}/walls")]
    [Authorize]
    public async Task<IActionResult> CreateWall([FromRoute] Guid stageId, [FromBody] WallDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _mapService.CreateWall(stageId, dto, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("stage/{stageId}/walls/{wallId}")]
    [Authorize]
    public async Task<IActionResult> UpdateWall([FromRoute] Guid stageId, [FromRoute] Guid wallId, [FromBody] WallDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _mapService.UpdateWall(wallId, dto, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("stage/{stageId}/walls/{wallId}")]
    [Authorize]
    public async Task<IActionResult> DeleteWall([FromRoute] Guid stageId, [FromRoute] Guid wallId)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            await _mapService.DeleteWall(wallId, originClientId);
            return Ok(new { message = "Mur supprimé." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpGet("stage/{stageId}/lights")]
    [Authorize]
    public async Task<IActionResult> GetLightSources([FromRoute] Guid stageId)
    {
        try
        {
            var result = await _mapService.GetLightSources(stageId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("stage/{stageId}/lights")]
    [Authorize]
    public async Task<IActionResult> CreateLightSource([FromRoute] Guid stageId, [FromBody] LightSourceDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _mapService.CreateLightSource(stageId, dto, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("stage/{stageId}/lights/{lightId}")]
    [Authorize]
    public async Task<IActionResult> UpdateLightSource([FromRoute] Guid stageId, [FromRoute] Guid lightId, [FromBody] LightSourceDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _mapService.UpdateLightSource(lightId, dto, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("stage/{stageId}/lights/{lightId}")]
    [Authorize]
    public async Task<IActionResult> DeleteLightSource([FromRoute] Guid stageId, [FromRoute] Guid lightId)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            await _mapService.DeleteLightSource(lightId, originClientId);
            return Ok(new { message = "Source lumineuse supprimée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("stage/{stageId}/weather")]
    [Authorize]
    public async Task<IActionResult> UpdateWeather([FromRoute] Guid stageId, [FromBody] UpdateWeatherRequest request)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            await _mapService.UpdateWeather(stageId, request.WeatherType, request.WeatherIntensity, request.WindAngle, originClientId);
            return Ok(new { message = "Météo mise à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("stage/{stageId}/time")]
    [Authorize]
    public async Task<IActionResult> UpdateTimeOfDay([FromRoute] Guid stageId, [FromBody] UpdateTimeOfDayRequest request)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            await _mapService.UpdateTimeOfDay(stageId, request.TimeOfDay, originClientId);
            return Ok(new { message = "Heure mise à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("stage/{stageId}/portals/{portalId}/traverse")]
    [Authorize]
    public async Task<IActionResult> TraversePortal([FromRoute] Guid stageId, [FromRoute] Guid portalId, [FromBody] TraversePortalRequest request)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _mapService.TraversePortal(portalId, request.TokenId, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }
}

public class TraversePortalRequest
{
    public Guid TokenId { get; set; }
}

public class UpdateTimeOfDayRequest
{
    public float TimeOfDay { get; set; }
}

public class UpdateWeatherRequest
{
    public string WeatherType { get; set; } = "none";
    public float WeatherIntensity { get; set; } = 0.5f;
    public float? WindAngle { get; set; } = null;
}

