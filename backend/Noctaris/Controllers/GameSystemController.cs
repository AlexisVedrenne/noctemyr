using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.GameSystems;

[ApiController]
[Route("api/gamesystems")]
public class GameSystemController : ControllerBase
{
    private readonly GameSystemRegistry _registry;

    public GameSystemController(GameSystemRegistry registry)
    {
        _registry = registry;
    }

    [HttpGet]
    [Authorize]
    public IActionResult GetAll()
    {
        var result = _registry.All.Select(s => new
        {
            key = s.Key,
            label = s.Label,
            description = s.Description
        });
        return Ok(result);
    }
}
