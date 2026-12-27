using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Demo;
using Noctaris.Services.Demo;

/// <summary>Demo instance (Demo:Enabled). Everywhere else, only the status answers.</summary>
[ApiController]
[Route("api/demo")]
public class DemoController : ControllerBase
{
    private readonly IDemoService _demo;

    public DemoController(IDemoService demo)
    {
        _demo = demo;
    }

    [HttpGet("status")]
    public IActionResult Status() => Ok(_demo.GetStatus());

    /// <summary>A visitor asks for a table: no account, the answer holds both sessions.</summary>
    [HttpPost("start")]
    public async Task<IActionResult> Start([FromBody] StartDemoDto dto) =>
        Ok(await _demo.StartAsync(dto.Language, HttpContext.Connection.RemoteIpAddress));

    // --- Preparation of the tables (the administrator account of the demo) ---

    [HttpGet("tables")]
    [Authorize(Roles = "SuperAdmin")]
    public IActionResult Pool() => Ok(_demo.GetPool());

    [HttpPost("session")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> OpenSetupSession([FromBody] DemoSetupDto dto) =>
        Ok(await _demo.OpenSetupSessionAsync(dto.Pseudo));

    [HttpPost("tables")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> AddTable([FromBody] NewDemoTableDto dto)
    {
        await _demo.AddTableAsync(dto);
        return Ok(_demo.GetPool());
    }
}
