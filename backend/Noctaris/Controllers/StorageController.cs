using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.Services.Storage;

/// <summary>Disk space of the signed-in account.</summary>
[ApiController]
[Route("api/storage")]
[Authorize]
public class StorageController : ControllerBase
{
    private readonly IAccountStorage _storage;

    public StorageController(IAccountStorage storage)
    {
        _storage = storage;
    }

    [HttpGet]
    public async Task<IActionResult> GetUsage() => Ok(await _storage.GetUsageAsync(CallerId()));

    /// <summary>The largest files first: where to make room.</summary>
    [HttpGet("files")]
    public async Task<IActionResult> GetLargestFiles() => Ok(await _storage.GetLargestFilesAsync(CallerId()));

    private Guid CallerId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
