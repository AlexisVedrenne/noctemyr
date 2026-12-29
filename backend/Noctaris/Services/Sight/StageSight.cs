using Microsoft.AspNetCore.SignalR;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.Token;
using Noctaris.DTOs.World;
using Noctaris.Hubs;
using Noctaris.Mappers;
using Noctaris.Repositories.SightRepo;
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.Sight
{
    /// <summary>
    /// Tokens out of sight never reach a player: each one gets the tokens they see (<see cref="SightRules"/>), a
    /// `TokenCreated` when one comes into view and a `TokenDeleted` when it leaves it. GMs are not concerned.
    /// Whatever changes the sight of a level (token, wall, vision, light, grid, fog) goes through here.
    /// </summary>
    public sealed class StageSight
    {
        private readonly IHubContext<GameHub, IGameClient> _hub;
        private readonly StageSightState _state;
        private readonly ISightRepository _repo;
        private readonly ICharacterViewResolver _views;
        private readonly PlayersViews _playersViews;

        public StageSight(IHubContext<GameHub, IGameClient> hub, StageSightState state, ISightRepository repo, ICharacterViewResolver views, PlayersViews playersViews)
        {
            _hub = hub;
            _state = state;
            _repo = repo;
            _views = views;
            _playersViews = playersViews;
        }

        // ---- Players coming and going ----

        /// <summary>A player's screen listens to the level: it has, or is about to ask for, the tokens in sight.</summary>
        public Task JoinAsync(Guid stageId, Guid userId, string connectionId) => LockedAsync(stageId, async stage =>
        {
            stage.Scene ??= await LoadAsync(stageId);
            if (stage.Scene == null) return;
            if (!stage.Viewers.TryGetValue(userId, out var viewer))
                stage.Viewers[userId] = viewer = new StageSightState.Viewer { Known = stage.Scene.VisibleTo(userId) };
            viewer.Connections.Add(connectionId);
        });

        public Task LeaveAsync(Guid stageId, Guid userId, string connectionId) => !_state.IsKnown(stageId) ? Task.CompletedTask : LockedAsync(stageId, stage =>
        {
            if (stage.Viewers.TryGetValue(userId, out var viewer) && viewer.Connections.Remove(connectionId) && viewer.Connections.Count == 0)
                stage.Viewers.Remove(userId);
            if (stage.Viewers.Count == 0) stage.Scene = null;
            return Task.CompletedTask;
        });

        /// <summary>The tokens a player sees among those of the level (answer to a request).</summary>
        public async Task<List<TokenDto>> FilterAsync(Guid stageId, Guid userId, IEnumerable<TokenDto> tokens)
        {
            List<TokenDto> seen = [];
            await SendVisibleAsync(stageId, userId, tokens, list => { seen = list; return Task.CompletedTask; });
            return seen;
        }

        /// <summary>Same, sent before any later change of the level.</summary>
        public Task SendVisibleAsync(Guid stageId, Guid userId, IEnumerable<TokenDto> tokens, Func<List<TokenDto>, Task> send) => LockedAsync(stageId, async stage =>
        {
            var visible = (stage.Scene ?? await LoadAsync(stageId))?.VisibleTo(userId) ?? [];
            await send(tokens.Where(t => visible.ContainsKey(t.Id)).Select(t => t.Numbered(visible[t.Id])).ToList());
        });

        // ---- Changes of the level ----

        public Task TokenAddedAsync(string stageId, TokenDto token) => ChangeAsync(Guid.Parse(stageId), scene => scene.Tokens[token.Id] = SightToken.Of(token));

        public Task TokenRemovedAsync(string stageId, Guid tokenId) => ChangeAsync(Guid.Parse(stageId), scene => scene.Tokens.Remove(tokenId));

        public Task TokenMovedAsync(string stageId, TokenUpdatedPayload move, string originClientId) => ChangeAsync(Guid.Parse(stageId), scene =>
        {
            if (!scene.Tokens.TryGetValue(move.Id, out var token)) return;
            (token.X, token.Y) = (move.PositionX, move.PositionY);
        }, (move, originClientId));

        public Task WallChangedAsync(string stageId, WallDto wall) => ChangeAsync(Guid.Parse(stageId), scene => scene.SetWall(wall));

        public Task WallRemovedAsync(string stageId, Guid wallId) => ChangeAsync(Guid.Parse(stageId), scene => scene.Walls.Remove(wallId));

        /// <summary>Vision, light or player of a character changed (<paramref name="character"/>: as this campaign has it).</summary>
        public async Task CharacterChangedAsync(Guid campaignId, CharacterDto character)
        {
            foreach (var stageId in _state.WatchedIn(campaignId))
                await ChangeAsync(stageId, scene =>
                {
                    foreach (var token in scene.Tokens.Values.Where(t => t.CharacterId == character.Id))
                        token.Take(character, character.Owner?.Id);
                });
        }

        /// <summary>Anything else (grid, fog, character removed): the level is read again.</summary>
        public Task ReloadAsync(Guid stageId) => LockedAsync(stageId, async stage =>
        {
            if (stage.Viewers.Count == 0) return;
            stage.Scene = await LoadAsync(stageId);
            await TellAsync(stageId, stage, null);
        });

        public async Task ReloadCampaignAsync(Guid campaignId)
        {
            foreach (var stageId in _state.WatchedIn(campaignId)) await ReloadAsync(stageId);
        }

        /// <summary>Something about one token (condition, sheet), for the players who have it.</summary>
        public Task SendToSeersAsync(string stageId, Guid tokenId, Func<IGameClient, Task> send)
        {
            var id = Guid.Parse(stageId);
            return LockedAsync(id, async stage =>
            {
                var groups = stage.Viewers.Where(v => v.Value.Known.ContainsKey(tokenId)).Select(v => HubGroups.StagePlayer(id, v.Key)).ToList();
                if (groups.Count > 0) await send(_hub.Clients.Groups(groups));
            });
        }

        // ---- Inside ----

        private async Task LockedAsync(Guid stageId, Func<StageSightState.Stage, Task> action)
        {
            var stage = _state.Of(stageId);
            await stage.Gate.WaitAsync();
            try { await action(stage); }
            finally { stage.Gate.Release(); }
        }

        private Task ChangeAsync(Guid stageId, Action<StageScene> change, (TokenUpdatedPayload Payload, string Origin)? move = null) => LockedAsync(stageId, async stage =>
        {
            if (stage.Scene == null) return;
            change(stage.Scene);
            await TellAsync(stageId, stage, move);
        });

        private async Task<StageScene?> LoadAsync(Guid stageId)
        {
            if (await _repo.FetchSettingsAsync(stageId) is not { } settings) return null;
            var tokens = (await _repo.FetchTokensAsync(stageId)).ToTokenDtos();
            await _views.ApplyToTokensAsync(tokens, settings.CampaignId);
            var scene = new StageScene
            {
                CampaignId = settings.CampaignId,
                GridSize = settings.GridSize,
                FogEnabled = settings.FogEnabled,
                Tokens = tokens.ToDictionary(t => t.Id, SightToken.Of),
            };
            foreach (var wall in await _repo.FetchWallsAsync(stageId))
                if (SightWall.Blocks(wall.Type, wall.IsDoorOpen)) scene.Walls[wall.Id] = new SightWall(wall.X1, wall.Y1, wall.X2, wall.Y2);
            return scene;
        }

        /// <summary>
        /// Tells each player what changed for them. No origin on what comes into or leaves their sight: it is the
        /// player who moved that needs it most, and a screen ignores the events it caused itself.
        /// </summary>
        private async Task TellAsync(Guid stageId, StageSightState.Stage stage, (TokenUpdatedPayload Payload, string Origin)? move)
        {
            var moved = new List<string>();
            var hidden = new Dictionary<Guid, List<string>>();
            var shown = new Dictionary<Guid, List<(string Group, int? Number)>>();
            var known = new List<(StageSightState.Viewer Viewer, Dictionary<Guid, int?> Now)>();
            foreach (var (userId, viewer) in stage.Viewers)
            {
                var now = stage.Scene?.VisibleTo(userId) ?? [];
                var group = HubGroups.StagePlayer(stageId, userId);
                foreach (var id in viewer.Known.Keys.Where(id => !now.ContainsKey(id))) Add(hidden, id, group);
                foreach (var (id, number) in now)
                {
                    if (!viewer.Known.TryGetValue(id, out var before) || before != number) Add(shown, id, (group, number));
                    else if (move?.Payload.Id == id) moved.Add(group);
                }
                known.Add((viewer, now));
            }

            var stageKey = stageId.ToString();
            if (move is { } m && moved.Count > 0) await _hub.Clients.Groups(moved).TokenUpdated(stageKey, m.Payload, m.Origin);
            foreach (var (id, groups) in hidden) await _hub.Clients.Groups(groups).TokenDeleted(stageKey, id.ToString(), string.Empty);
            if (shown.Count > 0)
            {
                var campaignId = stage.Scene!.CampaignId;
                var tokens = (await _repo.FetchTokensAsync(stageId, shown.Keys)).ToTokenDtos();
                await _views.ApplyToTokensAsync(tokens, campaignId);
                foreach (var token in await _playersViews.ForViewerAsync(campaignId, tokens, isGameMaster: false))
                    foreach (var same in shown[token.Id].GroupBy(s => s.Number))
                        await _hub.Clients.Groups(same.Select(s => s.Group).ToList()).TokenCreated(stageKey, token.Numbered(same.Key), string.Empty);
            }
            // Only once sent: after a failure, the next change tells them again.
            foreach (var (viewer, now) in known) viewer.Known = now;

            static void Add<T>(Dictionary<Guid, List<T>> map, Guid id, T value)
            {
                if (!map.TryGetValue(id, out var list)) map[id] = list = [];
                list.Add(value);
            }
        }
    }
}
