using AutoMapper;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.Token;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.Realtime;



[ApiController]
[Route("api/debugRealtime")]
public class DebugRealtimeController: ControllerBase
    {
        private readonly IRealtimeNotifier _realtime;
        private readonly ITokenRepository _tokenRepo;
        private readonly IMapper _mapper;
        public DebugRealtimeController(IRealtimeNotifier realtime, ITokenRepository tokenRepo, IMapper mapper)
        {
            _realtime = realtime;
            _tokenRepo = tokenRepo;
            _mapper = mapper;
        }

        [HttpPost("update")]
        public async Task<IActionResult> SendUpdate([FromQuery] string stageId, [FromQuery] string tokenId)
        {
            var token = await _tokenRepo.FetchTokenByIdAsync(Guid.Parse(tokenId));
            if (token is null) return NotFound(new { message = "Token introuvable" });
            var payload = new TokenUpdatedPayload
            {
                Id = token.Id,
                PositionX = token.PositionX,
                PositionY = token.PositionY,
                Rotation = token.Rotation,
            };
            await _realtime.BroadcastTokenUpdated(stageId, payload, "debug");
            return Ok(new { message = "TokenUpdated broadcasted" });
        }

        // 2) Envoie un Created (si tu as un token DTO prêt)
        // curl -X POST http://localhost:5000/debug/realtime/create?stageId=<GUID>&tokenId=<GUID>
        [HttpPost("create")]
        public async Task<IActionResult> SendCreate([FromQuery] string stageId, [FromQuery] string tokenId)
        {
            var token = await _tokenRepo.FetchTokenByIdAsync(Guid.Parse(tokenId));
            if (token is null) return NotFound(new { message = "Token introuvable" });
            var dto = _mapper.Map<TokenDto>(token);
            await _realtime.BroadcastTokenCreated(stageId, dto, "debug");
            return Ok(new { message = "TokenCreated broadcasted" });
        }

        // 3) Envoie un Deleted
        // curl -X POST http://localhost:5000/debug/realtime/delete?stageId=<GUID>&tokenId=<GUID>
        [HttpPost("delete")]
        public async Task<IActionResult> SendDelete([FromQuery] string stageId, [FromQuery] string tokenId)
        {
            await _realtime.BroadcastTokenDeleted(stageId, tokenId, "debug");
            return Ok(new { message = "TokenDeleted broadcasted" });
        }

    }
