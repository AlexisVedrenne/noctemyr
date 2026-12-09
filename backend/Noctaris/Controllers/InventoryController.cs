using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Inventory;
using Noctaris.Exceptions;
using Noctaris.Services.Access;
using Noctaris.Services.InventoryService;
using System.Security.Claims;

[ApiController]
[Route("api/character/{characterId}/inventory")]
[Authorize]
public class InventoryController : ControllerBase
{
    private readonly IInventoryService _inventoryService;
    private readonly ICampaignAccessService _access;

    public InventoryController(IInventoryService inventoryService, ICampaignAccessService access)
    {
        _inventoryService = inventoryService;
        _access = access;
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
        return Guid.Parse(claim);
    }

    [HttpGet]
    public async Task<IActionResult> GetInventory([FromRoute] Guid characterId, [FromQuery] Guid? tokenId)
    {
        await _access.EnsureCharacterMemberAsync(characterId, GetUserId());
        var items = await _inventoryService.GetInventoryAsync(characterId, tokenId);
        return Ok(items);
    }

    [HttpPost]
    public async Task<IActionResult> AddItem([FromRoute] Guid characterId, [FromQuery] Guid? tokenId, [FromBody] CreateInventoryItemDto dto)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureCanControlCharacterAsync(characterId, GetUserId());
        var item = await _inventoryService.AddItemAsync(characterId, tokenId, GetUserId(), dto, clientId);
        return Ok(new { item, message = "Objet ajouté." });
    }

    [HttpPut("{itemId}")]
    public async Task<IActionResult> UpdateItem([FromRoute] Guid characterId, [FromRoute] Guid itemId, [FromBody] CreateInventoryItemDto dto)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureCanControlCharacterAsync(characterId, GetUserId());
        var item = await _inventoryService.UpdateItemAsync(characterId, itemId, GetUserId(), dto, clientId);
        return Ok(new { item, message = "Objet mis à jour." });
    }

    [HttpDelete("{itemId}")]
    public async Task<IActionResult> DeleteItem([FromRoute] Guid characterId, [FromRoute] Guid itemId)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureCanControlCharacterAsync(characterId, GetUserId());
        await _inventoryService.DeleteItemAsync(characterId, itemId, GetUserId(), clientId);
        return Ok(new { message = "Objet supprimé." });
    }

    [HttpPost("{itemId}/give")]
    public async Task<IActionResult> GiveItem([FromRoute] Guid characterId, [FromRoute] Guid itemId, [FromBody] GiveInventoryItemDto dto)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var sourceCampaignId = await _access.EnsureCanControlCharacterAsync(characterId, GetUserId(), PlayerActionScope.Map);
        var (targetCampaignId, _) = await _access.EnsureCharacterMemberAsync(dto.TargetCharacterId, GetUserId());
        if (targetCampaignId != sourceCampaignId)
            throw new AppException("Le destinataire doit être dans la même campagne.", 400);
        var item = await _inventoryService.GiveItemAsync(characterId, itemId, dto, GetUserId(), clientId);
        return Ok(new { item, message = "Objet donné." });
    }

    [HttpPost("pickup/{pinId}")]
    public async Task<IActionResult> PickupPin([FromRoute] Guid characterId, [FromRoute] Guid pinId, [FromQuery] Guid? tokenId)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var characterCampaignId = await _access.EnsureCanControlCharacterAsync(characterId, GetUserId(), PlayerActionScope.Map);
        if (await _access.GetCampaignIdForStageAsync(await _access.GetStageIdForPinAsync(pinId)) != characterCampaignId)
            throw new AppException("Épingle introuvable.", 404);
        var item = await _inventoryService.PickupPinAsync(characterId, tokenId, pinId, GetUserId(), clientId);
        return Ok(new { item, message = "Objet ramassé." });
    }
}
