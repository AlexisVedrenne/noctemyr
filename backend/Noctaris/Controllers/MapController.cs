using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Services.Access;
using Noctaris.Services.MapService;
using System.Security.Claims;

[ApiController]
[Route("api/map")]
public class MapController : ControllerBase
{
    private readonly IMapService _mapService;
    private readonly IPortalService _portalService;
    private readonly IWallService _wallService;
    private readonly ILightService _lightService;
    private readonly IRoofService _roofService;
    private readonly ICampaignAccessService _access;
    public MapController(IMapService mapService, IPortalService portalService, IWallService wallService, ILightService lightService, IRoofService roofService, ICampaignAccessService access)
    {
        _roofService = roofService;
        _mapService = mapService;
        _portalService = portalService;
        _wallService = wallService;
        _lightService = lightService;
        _access = access;
    }

    private Guid UserId => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
        ? id
        : throw new AppException("Token invalide.", 401);

    // A portal may only lead to a stage (and a return portal) of the same campaign.
    private async Task EnsurePortalTargetsInCampaign(Guid campaignId, StagePortalDto dto)
    {
        if (await _access.GetCampaignIdForStageAsync(dto.TargetStageId) != campaignId)
            throw new AppException("La scène cible doit appartenir à la même campagne.", 400);
        if (dto.ReturnPortalId is Guid returnId
            && await _access.GetCampaignIdForStageAsync(await _access.GetStageIdForPortalAsync(returnId)) != campaignId)
            throw new AppException("Le portail retour doit appartenir à la même campagne.", 400);
    }

    [HttpGet("{campaignId}/all")]
    [Authorize]
    public async Task<IActionResult> GetAllMap([FromRoute]Guid campaignId)
    {
        await _access.EnsureMemberAsync(campaignId, UserId);
        var result = await _mapService.FetchAllMapFromCampaign(campaignId);
        return Ok(result);
    }
    [HttpPost]
    [Authorize]
    public async Task<IActionResult> CreateMap([FromBody] MapDto mapDto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureGameMasterAsync(mapDto.Campaign?.Id ?? Guid.Empty, UserId);
        var id = await _mapService.CreateMapAsync(mapDto, originClientId);
        return Ok(new { message = "Carte créée.", id });
    }
    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteMap([FromRoute] Guid id)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureMapGameMasterAsync(id, UserId);
        await _mapService.DeleteMap(id, originClientId);
        return Ok(new { message = "Carte supprimée." });
    }
    [HttpPost("stage/{idMap}")]
    [Authorize]
    public async Task<IActionResult> CreateMapStage([FromBody] MapStageDto mapStageDto, [FromRoute] Guid idMap)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureMapGameMasterAsync(idMap, UserId);
        await _mapService.CreateMapStage(mapStageDto,idMap, originClientId);
        return Ok(new { message = "Niveau créé." });
    }
    [HttpDelete("stage/{idMapStage}")]
    [Authorize]
    public async Task<IActionResult> DeleteMapStage([FromRoute] Guid idMapStage)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(idMapStage, UserId);
        await _mapService.DeleteMapStage(idMapStage, originClientId);
        return Ok(new { message = "Niveau supprimé." });
    }
    [HttpPost("stage/{stageId}/activate")]
    [Authorize]
    public async Task<IActionResult> ActivateStage([FromRoute] Guid stageId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(stageId, UserId);
        var dto = await _mapService.ActivateStage(stageId, originClientId);
        return Ok(dto);
    }

    [HttpPut("save/config")]
    [Authorize]
    public async Task<IActionResult> SaveMapConfig([FromBody] MapDto mapDto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureMapGameMasterAsync(mapDto.Id, UserId);
        await _mapService.SaveMapConfig(mapDto, originClientId);
        return Ok(new { message = "Carte mise à jour." });
    }
    [HttpPut("stage/save/config")]
    [Authorize]
    public async Task<IActionResult> SaveMapStageConfig([FromBody] MapStageDto mpaStageDto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(mpaStageDto.Id, UserId);
        await _mapService.SaveMapStageConfig(mpaStageDto, originClientId);
        return Ok(new { message = "Niveau mis à jour." });
    }

    [HttpPost("stage/{stageId}/portals")]
    [Authorize]
    public async Task<IActionResult> CreatePortal([FromRoute] Guid stageId, [FromBody] StagePortalDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await EnsurePortalTargetsInCampaign(await _access.EnsureStageGameMasterAsync(stageId, UserId), dto);
        var result = await _portalService.CreatePortal(stageId, dto, originClientId);
        return Ok(result);
    }

    [HttpPut("stage/{stageId}/portals/{portalId}")]
    [Authorize]
    public async Task<IActionResult> UpdatePortal([FromRoute] Guid stageId, [FromRoute] Guid portalId, [FromBody] StagePortalDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await EnsurePortalTargetsInCampaign(await _access.EnsureStageGameMasterAsync(await _access.GetStageIdForPortalAsync(portalId), UserId), dto);
        var result = await _portalService.UpdatePortal(portalId, dto, originClientId);
        return Ok(result);
    }

    [HttpDelete("stage/{stageId}/portals/{portalId}")]
    [Authorize]
    public async Task<IActionResult> DeletePortal([FromRoute] Guid stageId, [FromRoute] Guid portalId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(await _access.GetStageIdForPortalAsync(portalId), UserId);
        await _portalService.DeletePortal(portalId, originClientId);
        return Ok(new { message = "Portail supprimé." });
    }

    [HttpGet("stage/{stageId}")]
    [Authorize]
    public async Task<IActionResult> GetStage([FromRoute] Guid stageId)
    {
        await _access.EnsureStageMemberAsync(stageId, UserId);
        return Ok(await _mapService.FetchStage(stageId));
    }

    [HttpGet("stage/{stageId}/walls")]
    [Authorize]
    public async Task<IActionResult> GetWalls([FromRoute] Guid stageId)
    {
        await _access.EnsureStageMemberAsync(stageId, UserId);
        var result = await _wallService.GetWalls(stageId);
        return Ok(result);
    }

    [HttpPost("stage/{stageId}/walls")]
    [Authorize]
    public async Task<IActionResult> CreateWall([FromRoute] Guid stageId, [FromBody] WallDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(stageId, UserId);
        var result = await _wallService.CreateWall(stageId, dto, originClientId);
        return Ok(result);
    }

    [HttpPut("stage/{stageId}/walls/{wallId}")]
    [Authorize]
    public async Task<IActionResult> UpdateWall([FromRoute] Guid stageId, [FromRoute] Guid wallId, [FromBody] WallDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var (campaignId, isGm) = await _access.EnsureStageMemberAsync(await _access.GetStageIdForWallAsync(wallId), UserId);
        if (!isGm) await _access.EnsurePlayerCanActAsync(campaignId, UserId, PlayerActionScope.Map);
        var result = isGm
            ? await _wallService.UpdateWall(wallId, dto, originClientId)
            : await _wallService.SetDoorOpenAsPlayer(wallId, dto.IsDoorOpen, originClientId);
        return Ok(result);
    }

    [HttpDelete("stage/{stageId}/walls/{wallId}")]
    [Authorize]
    public async Task<IActionResult> DeleteWall([FromRoute] Guid stageId, [FromRoute] Guid wallId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(await _access.GetStageIdForWallAsync(wallId), UserId);
        await _wallService.DeleteWall(wallId, originClientId);
        return Ok(new { message = "Mur supprimé." });
    }

    // Roofs: every member reads them (their weather is masked), only the GM draws them.
    [HttpGet("stage/{stageId}/roofs")]
    [Authorize]
    public async Task<IActionResult> GetRoofs([FromRoute] Guid stageId)
    {
        await _access.EnsureStageMemberAsync(stageId, UserId);
        return Ok(await _roofService.GetRoofs(stageId));
    }

    [HttpPost("stage/{stageId}/roofs")]
    [Authorize]
    public async Task<IActionResult> CreateRoof([FromRoute] Guid stageId, [FromBody] RoofDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(stageId, UserId);
        return Ok(await _roofService.CreateRoof(stageId, dto, originClientId));
    }

    [HttpPut("stage/{stageId}/roofs/{roofId}")]
    [Authorize]
    public async Task<IActionResult> UpdateRoof([FromRoute] Guid stageId, [FromRoute] Guid roofId, [FromBody] RoofDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(await _access.GetStageIdForRoofAsync(roofId), UserId);
        return Ok(await _roofService.UpdateRoof(roofId, dto, originClientId));
    }

    [HttpDelete("stage/{stageId}/roofs/{roofId}")]
    [Authorize]
    public async Task<IActionResult> DeleteRoof([FromRoute] Guid stageId, [FromRoute] Guid roofId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(await _access.GetStageIdForRoofAsync(roofId), UserId);
        await _roofService.DeleteRoof(roofId, originClientId);
        return Ok(new { message = "Toit supprimé." });
    }

    [HttpGet("stage/{stageId}/lights")]
    [Authorize]
    public async Task<IActionResult> GetLightSources([FromRoute] Guid stageId)
    {
        await _access.EnsureStageMemberAsync(stageId, UserId);
        var result = await _lightService.GetLightSources(stageId);
        return Ok(result);
    }

    [HttpPost("stage/{stageId}/lights")]
    [Authorize]
    public async Task<IActionResult> CreateLightSource([FromRoute] Guid stageId, [FromBody] LightSourceDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(stageId, UserId);
        var result = await _lightService.CreateLightSource(stageId, dto, originClientId);
        return Ok(result);
    }

    [HttpPut("stage/{stageId}/lights/{lightId}")]
    [Authorize]
    public async Task<IActionResult> UpdateLightSource([FromRoute] Guid stageId, [FromRoute] Guid lightId, [FromBody] LightSourceDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(await _access.GetStageIdForLightAsync(lightId), UserId);
        var result = await _lightService.UpdateLightSource(lightId, dto, originClientId);
        return Ok(result);
    }

    /// <summary>Animations of many lights of the map at once (GM).</summary>
    [HttpPut("{mapId}/lights/animations")]
    [Authorize]
    public async Task<IActionResult> SetLightAnimations([FromRoute] Guid mapId, [FromBody] LightAnimationBatchDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureMapGameMasterAsync(mapId, UserId);
        var result = await _lightService.SetAnimations(mapId, dto, originClientId);
        return Ok(result);
    }

    [HttpDelete("stage/{stageId}/lights/{lightId}")]
    [Authorize]
    public async Task<IActionResult> DeleteLightSource([FromRoute] Guid stageId, [FromRoute] Guid lightId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(await _access.GetStageIdForLightAsync(lightId), UserId);
        await _lightService.DeleteLightSource(lightId, originClientId);
        return Ok(new { message = "Source lumineuse supprimée." });
    }

    [HttpPut("stage/{stageId}/weather")]
    [Authorize]
    public async Task<IActionResult> UpdateWeather([FromRoute] Guid stageId, [FromBody] UpdateWeatherRequest request)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(stageId, UserId);
        await _mapService.UpdateWeather(stageId, request.WeatherType, request.WeatherIntensity, request.WindAngle, originClientId,
            request.CloudDensity, request.CloudSpeed);
        return Ok(new { message = "Météo mise à jour." });
    }

    [HttpPut("stage/{stageId}/time")]
    [Authorize]
    public async Task<IActionResult> UpdateTimeOfDay([FromRoute] Guid stageId, [FromBody] UpdateTimeOfDayRequest request)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageGameMasterAsync(stageId, UserId);
        await _mapService.UpdateTimeOfDay(stageId, request.TimeOfDay, originClientId);
        return Ok(new { message = "Heure mise à jour." });
    }

    [HttpPost("stage/{stageId}/portals/{portalId}/traverse")]
    [Authorize]
    public async Task<IActionResult> TraversePortal([FromRoute] Guid stageId, [FromRoute] Guid portalId, [FromBody] TraversePortalRequest request)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureStageMemberAsync(await _access.GetStageIdForPortalAsync(portalId), UserId);
        await _access.EnsureCanControlTokenAsync(request.TokenId, UserId, isMove: true);
        var result = await _portalService.TraversePortal(portalId, request.TokenId, originClientId);
        return Ok(result);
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
    /// <summary>Absent = kept.</summary>
    public float? CloudDensity { get; set; } = null;
    /// <summary>Absent = kept.</summary>
    public float? CloudSpeed { get; set; } = null;
}

