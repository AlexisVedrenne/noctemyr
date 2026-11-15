using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Playlist;
using Noctaris.Exceptions;
using Noctaris.Services.Access;
using Noctaris.Services.Playlist;
using System.Security.Claims;

[ApiController]
[Route("api/playlist")]
public class PlaylistController : ControllerBase
{
    private readonly IPlaylistService _service;
    private readonly ICampaignAccessService _access;

    public PlaylistController(IPlaylistService service, ICampaignAccessService access)
    {
        _service = service;
        _access = access;
    }

    private Guid UserId => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
        ? id
        : throw new AppException("Token invalide.", 401);

    // Track endpoints carry both ids: the track must belong to the playlist the GM controls.
    private async Task EnsureTrackGameMaster(Guid playlistId, Guid trackId)
    {
        var campaignId = await _access.GetCampaignIdForPlaylistAsync(playlistId);
        await _access.EnsureGameMasterAsync(campaignId, UserId);
        if (await _access.GetCampaignIdForTrackAsync(trackId) != campaignId)
            throw new AppException("Piste introuvable.", 404);
    }

    [HttpGet("campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetByCampaign([FromRoute] Guid campaignId)
    {
        try
        {
            await _access.EnsureMemberAsync(campaignId, UserId);
            var playlists = await _service.FetchByCampaignAsync(campaignId);
            return Ok(playlists);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> Create([FromRoute] Guid campaignId, [FromBody] CreatePlaylistDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await _access.EnsureGameMasterAsync(campaignId, UserId);
            var result = await _service.CreateAsync(campaignId, dto.Name, originClientId);
            return Ok(new { dto = result, message = "Playlist créée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("{id}")]
    [Authorize]
    public async Task<IActionResult> Rename([FromRoute] Guid id, [FromBody] CreatePlaylistDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForPlaylistAsync(id), UserId);
            var result = await _service.RenameAsync(id, dto.Name, originClientId);
            return Ok(new { dto = result, message = "Playlist renommée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> Delete([FromRoute] Guid id)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForPlaylistAsync(id), UserId);
            await _service.DeleteAsync(id, originClientId);
            return Ok(new { message = "Playlist supprimée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("{id}/tracks")]
    [Authorize]
    public async Task<IActionResult> AddTrack([FromRoute] Guid id, [FromBody] PlaylistTrackDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForPlaylistAsync(id), UserId);
            var result = await _service.AddTrackAsync(id, dto, originClientId);
            return Ok(new { dto = result, message = "Piste ajoutée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("{id}/tracks/{trackId}")]
    [Authorize]
    public async Task<IActionResult> UpdateTrack([FromRoute] Guid id, [FromRoute] Guid trackId, [FromBody] PlaylistTrackDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await EnsureTrackGameMaster(id, trackId);
            var result = await _service.UpdateTrackAsync(trackId, dto, originClientId);
            return Ok(new { dto = result, message = "Piste mise à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("{id}/tracks/{trackId}")]
    [Authorize]
    public async Task<IActionResult> DeleteTrack([FromRoute] Guid id, [FromRoute] Guid trackId)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await EnsureTrackGameMaster(id, trackId);
            await _service.DeleteTrackAsync(trackId, originClientId);
            return Ok(new { message = "Piste supprimée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("{id}/tracks/reorder")]
    [Authorize]
    public async Task<IActionResult> ReorderTracks([FromRoute] Guid id, [FromBody] List<TrackOrderDto> orders)
    {
        try
        {
            await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForPlaylistAsync(id), UserId);
            await _service.ReorderTracksAsync(id, orders.Select(o => (o.Id, o.Order)));
            return Ok(new { message = "Ordre mis à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("campaign/{campaignId}/play")]
    [Authorize]
    public async Task<IActionResult> Play([FromRoute] Guid campaignId, [FromBody] PlayTrackDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await _access.EnsureGameMasterAsync(campaignId, UserId);
            if (await _access.GetCampaignIdForTrackAsync(dto.TrackId) != campaignId)
                throw new AppException("Piste introuvable.", 404);
            await _service.BroadcastPlayAsync(campaignId, dto.TrackId, dto.LoopTrack, dto.LoopPlaylist, originClientId);
            return Ok(new { message = "Lecture diffusée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("campaign/{campaignId}/stop")]
    [Authorize]
    public async Task<IActionResult> Stop([FromRoute] Guid campaignId)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
            await _access.EnsureGameMasterAsync(campaignId, UserId);
            await _service.BroadcastStopAsync(campaignId, originClientId);
            return Ok(new { message = "Lecture arrêtée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }
}

public record CreatePlaylistDto(string Name);
public record TrackOrderDto(Guid Id, int Order);
public record PlayTrackDto(Guid TrackId, bool LoopTrack, bool LoopPlaylist);
