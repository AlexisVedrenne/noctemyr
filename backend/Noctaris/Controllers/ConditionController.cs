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
        try
        {
            var result = await _conditionService.GetAllDefinitions();
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> Create([FromBody] ConditionDefinitionDto dto)
    {
        try
        {
            var result = await _conditionService.CreateDefinition(dto);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> Update([FromRoute] Guid id, [FromBody] ConditionDefinitionDto dto)
    {
        try
        {
            var result = await _conditionService.UpdateDefinition(id, dto);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> Delete([FromRoute] Guid id)
    {
        try
        {
            await _conditionService.DeleteDefinition(id);
            return Ok(new { message = "Condition supprimée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }
}
