using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Inventory;
using Noctaris.Exceptions;
using Noctaris.Services.InventoryService;
using System.Security.Claims;

[ApiController]
[Route("api/character/{characterId}/inventory")]
[Authorize]
public class InventoryController : ControllerBase
{
    private readonly IInventoryService _inventoryService;

    public InventoryController(IInventoryService inventoryService)
    {
        _inventoryService = inventoryService;
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
        return Guid.Parse(claim);
    }

    [HttpGet]
    public async Task<IActionResult> GetInventory([FromRoute] Guid characterId)
    {
        try
        {
            var items = await _inventoryService.GetInventoryAsync(characterId);
            return Ok(items);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost]
    public async Task<IActionResult> AddItem([FromRoute] Guid characterId, [FromBody] CreateInventoryItemDto dto)
    {
        try
        {
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var item = await _inventoryService.AddItemAsync(characterId, GetUserId(), dto, clientId);
            return Ok(new { item, message = "Objet ajouté." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("{itemId}")]
    public async Task<IActionResult> UpdateItem([FromRoute] Guid characterId, [FromRoute] Guid itemId, [FromBody] CreateInventoryItemDto dto)
    {
        try
        {
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var item = await _inventoryService.UpdateItemAsync(characterId, itemId, GetUserId(), dto, clientId);
            return Ok(new { item, message = "Objet mis à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("{itemId}")]
    public async Task<IActionResult> DeleteItem([FromRoute] Guid characterId, [FromRoute] Guid itemId)
    {
        try
        {
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            await _inventoryService.DeleteItemAsync(characterId, itemId, GetUserId(), clientId);
            return Ok(new { message = "Objet supprimé." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("{itemId}/give")]
    public async Task<IActionResult> GiveItem([FromRoute] Guid characterId, [FromRoute] Guid itemId, [FromBody] GiveInventoryItemDto dto)
    {
        try
        {
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var item = await _inventoryService.GiveItemAsync(characterId, itemId, dto.TargetCharacterId, GetUserId(), clientId);
            return Ok(new { item, message = "Objet donné." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("pickup/{pinId}")]
    public async Task<IActionResult> PickupPin([FromRoute] Guid characterId, [FromRoute] Guid pinId)
    {
        try
        {
            var clientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var item = await _inventoryService.PickupPinAsync(characterId, pinId, GetUserId(), clientId);
            return Ok(new { item, message = "Objet ramassé." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }
}
