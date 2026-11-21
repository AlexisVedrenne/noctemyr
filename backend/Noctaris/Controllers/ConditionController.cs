using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Condition;
using Noctaris.Exceptions;
using Noctaris.Services.ConditionService;

[ApiController]
[Route("api/admin/conditions")]
[Authorize]
public class ConditionController : ControllerBase
{
    private readonly IConditionService _conditionService;

    public ConditionController(IConditionService conditionService)
    {
        _conditionService = conditionService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var result = await _conditionService.GetAllDefinitions();
        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> Create([FromBody] ConditionDefinitionDto dto)
    {
        var result = await _conditionService.CreateDefinition(dto);
        return Ok(result);
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> Update([FromRoute] Guid id, [FromBody] ConditionDefinitionDto dto)
    {
        var result = await _conditionService.UpdateDefinition(id, dto);
        return Ok(result);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> Delete([FromRoute] Guid id)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _conditionService.DeleteDefinition(id, originClientId);
        return Ok(new { message = "Condition supprimée." });
    }
}
