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

    // Campaign of the action: the token's when there is one, else ?campaignId= (null = the character's origin).
    private async Task<Guid?> ContextAsync(Guid? campaignId, Guid? tokenId)
        => tokenId is Guid t ? await _access.GetCampaignIdForTokenAsync(t) : campaignId;

    [HttpGet]
    public async Task<IActionResult> GetInventory([FromRoute] Guid characterId, [FromQuery] Guid? tokenId, [FromQuery] Guid? campaignId)
    {
        var (contextId, isGm) = await _access.EnsureCharacterMemberAsync(characterId, GetUserId(), await ContextAsync(campaignId, tokenId));
        // What a GM's character carries is part of its sheet: not for the players.
        if (!isGm && !await _access.HasPlayerAsync(characterId))
            throw new AppException("Seul le MJ peut voir cet inventaire.", 403);
        var items = await _inventoryService.GetInventoryAsync(characterId, tokenId, contextId);
        return Ok(items);
    }

    [HttpPost]
    public async Task<IActionResult> AddItem([FromRoute] Guid characterId, [FromQuery] Guid? tokenId, [FromQuery] Guid? campaignId, [FromBody] CreateInventoryItemDto dto)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var contextId = await _access.EnsureCanControlCharacterAsync(characterId, GetUserId(), campaignId: await ContextAsync(campaignId, tokenId));
        var item = await _inventoryService.AddItemAsync(characterId, tokenId, contextId, GetUserId(), dto, clientId);
        return Ok(new { item, message = "Objet ajouté." });
    }

    [HttpPut("{itemId}")]
    public async Task<IActionResult> UpdateItem([FromRoute] Guid characterId, [FromRoute] Guid itemId, [FromQuery] Guid? campaignId, [FromBody] CreateInventoryItemDto dto)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var contextId = await _access.EnsureCanControlCharacterAsync(characterId, GetUserId(), campaignId: campaignId);
        var item = await _inventoryService.UpdateItemAsync(characterId, itemId, contextId, GetUserId(), dto, clientId);
        return Ok(new { item, message = "Objet mis à jour." });
    }

    [HttpDelete("{itemId}")]
    public async Task<IActionResult> DeleteItem([FromRoute] Guid characterId, [FromRoute] Guid itemId, [FromQuery] Guid? campaignId)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var contextId = await _access.EnsureCanControlCharacterAsync(characterId, GetUserId(), campaignId: campaignId);
        await _inventoryService.DeleteItemAsync(characterId, itemId, contextId, GetUserId(), clientId);
        return Ok(new { message = "Objet supprimé." });
    }

    [HttpPost("{itemId}/give")]
    public async Task<IActionResult> GiveItem([FromRoute] Guid characterId, [FromRoute] Guid itemId, [FromQuery] Guid? campaignId, [FromBody] GiveInventoryItemDto dto)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var sourceCampaignId = await _access.EnsureCanControlCharacterAsync(characterId, GetUserId(), PlayerActionScope.Map, campaignId);
        await _access.EnsureCharacterMemberAsync(dto.TargetCharacterId, GetUserId(), sourceCampaignId,
            "Le destinataire doit être dans la même campagne.");
        var item = await _inventoryService.GiveItemAsync(characterId, itemId, sourceCampaignId, dto, GetUserId(), clientId);
        return Ok(new { item, message = "Objet donné." });
    }

    [HttpPost("pickup/{pinId}")]
    public async Task<IActionResult> PickupPin([FromRoute] Guid characterId, [FromRoute] Guid pinId, [FromQuery] Guid? tokenId)
    {
        var clientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var pinCampaignId = await _access.GetCampaignIdForStageAsync(await _access.GetStageIdForPinAsync(pinId))
            ?? throw new AppException("Épingle introuvable.", 404);
        await _access.EnsureCanControlCharacterAsync(characterId, GetUserId(), PlayerActionScope.Map, pinCampaignId, "Épingle introuvable.");
        var item = await _inventoryService.PickupPinAsync(characterId, tokenId, pinCampaignId, pinId, GetUserId(), clientId);
        return Ok(new { item, message = "Objet ramassé." });
    }
}
