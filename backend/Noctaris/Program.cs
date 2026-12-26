using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Noctaris.Data;
using Noctaris.Hubs;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CampaignInvitationRepo;
using Noctaris.Repositories.InvitationRepo;
using Noctaris.Repositories.PasswordResetRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.CharacterTypeRepo;
using Noctaris.Repositories.ChatRepo;
using Noctaris.Repositories.ExplorationHistoryRepo;
using Noctaris.Repositories.MapRepo;
using Noctaris.Repositories.MediaRepo;
using Noctaris.Repositories.RoleRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Repositories.WorldRepo;
using Noctaris.Services.Access;
using Noctaris.Services.CampaignInvite;
using Noctaris.Services.Admin;
using Noctaris.Services.Auth;
using Noctaris.Services.CampaignService;
using Noctaris.Services.CharacterService;
using Noctaris.Services.CharacterTypeService;
using Noctaris.Services.ChatService;
using Noctaris.Services.Journal;
using Noctaris.Repositories.JournalRepo;
using Noctaris.Services.MapPinService;
using Noctaris.Repositories.MapPinRepo;
using Noctaris.Services.Combat;
using Noctaris.Repositories.CombatRepo;
using Noctaris.Services.Lore;
using Noctaris.Repositories.LoreRepo;
using Noctaris.Services.Timeline;
using Noctaris.Repositories.TimelineRepo;
using Noctaris.Services.Encounter;
using Noctaris.Repositories.EncounterRepo;
using Noctaris.Services.ConditionService;
using Noctaris.Services.GameSystemDefinitions;
using Noctaris.Repositories.ConditionRepo;
using Noctaris.Repositories.GameSystemRepo;
using Noctaris.Services.InventoryService;
using Noctaris.Repositories.InventoryRepo;
using Noctaris.Services.Playlist;
using Noctaris.Repositories.PlaylistRepo;
using Noctaris.Services.ExplorationHistoryService;
using Noctaris.Services.MapExport;
using Noctaris.Services.MapService;
using Noctaris.Services.MediaService;
using Noctaris.Services.Storage;
using Noctaris.Services.Email;
using Noctaris.Services.Dice;
using Noctaris.Services.Realtime;
using Noctaris.Services.TokenService;
using Noctaris.Services.WorldService;
using Noctaris.GameSystems;
using Noctaris.Services.StageSnapshot;
using StackExchange.Redis;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.DataProtection;
using Noctaris.Helpers;

var builder = WebApplication.CreateBuilder(args);
var env = builder.Environment.EnvironmentName;
Console.WriteLine($"Environment: {env}");

var uploadPath = Path.Combine(builder.Environment.ContentRootPath, "uploads");
Directory.CreateDirectory(uploadPath);
builder.Configuration["Storage:Path"] = uploadPath;

// --- Configuration cl� JWT ---
// Self-hosting (Docker): a key drawn at the first start and kept in the data volume when none is configured.
builder.Configuration["JwtKey"] = SelfHosting.JwtKey(builder.Configuration, Path.Combine(builder.Environment.ContentRootPath, "data"));
SelfHosting.EnsureSafeDeployment(builder.Configuration);
SelfHosting.ApplyPublicUrl(builder.Configuration);
var key = Encoding.ASCII.GetBytes(builder.Configuration["JwtKey"]!);

// --- Behind a reverse proxy (Docker: nginx of the web image, Caddy) ---
// The client's address comes from X-Forwarded-For, else every player shares the proxy's address (login rate
// limit for all). Only when asked (Proxy:TrustForwardedHeaders): an API reached directly could be lied to.
var trustProxy = builder.Configuration.GetValue<bool>("Proxy:TrustForwardedHeaders");
if (trustProxy)
{
    // Keys kept with the instance's data (Docker volume), not in the container.
    builder.Services.AddDataProtection()
        .PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(builder.Environment.ContentRootPath, "data", "keys")));
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardLimit = 2;
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
    });
}

// --- CORS ---
var frontendOrigins = builder.Configuration["Cors:AllowedOrigins"]?.Split(',', StringSplitOptions.RemoveEmptyEntries)
    ?? new[] { "http://localhost:9000" };

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
        policy.WithOrigins(frontendOrigins)
              .WithHeaders("Content-Type", "Authorization", "X-Client-Id", "X-Requested-With", "X-SignalR-User-Agent")
              .WithMethods("GET", "POST", "PUT", "DELETE")
              .AllowCredentials());
});

// --- Errors: AppException → status + message, everything else → logged generic 500 ---
builder.Services.AddExceptionHandler<Noctaris.Exceptions.GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

// --- Controllers + JSON ---
builder.Services.AddControllers(opt => opt.Filters.Add<Noctaris.Localization.LocalizedMessageFilter>())
    .AddJsonOptions(opt =>
    {
        opt.JsonSerializerOptions.ReferenceHandler =
            System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
        opt.JsonSerializerOptions.Converters.Add(
            new System.Text.Json.Serialization.JsonStringEnumConverter());
    });

// --- DbContext (PostgreSQL) ---
builder.Services.AddDbContext<NoctarisContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// --- D�pendances Repositories ---
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IRoleRepository, RoleRepository>();
builder.Services.AddScoped<IInvitationRepository, InvitationRepository>();
builder.Services.AddScoped<IPasswordResetRepository, PasswordResetRepository>();
builder.Services.AddScoped<ICampaignInvitationRepository, CampaignInvitationRepository>();
builder.Services.AddScoped<IWorldRepository, WorldRepository>();
builder.Services.AddScoped<ICampaignRepository, CampaignRepository>();
builder.Services.AddScoped<ICharacterRepository, CharacterRepository>();
builder.Services.AddScoped<ICharacterTypeRepository, CharacterTypeRepository>();
builder.Services.AddScoped<IMediaRepository, MediaRepository>();
builder.Services.AddScoped<IMapRepository, MapRepository>();
builder.Services.AddScoped<ITokenRepository, TokenRepository>();
builder.Services.AddScoped<IExplorationHistoryRepository, ExplorationHistoryRepository>();
builder.Services.AddScoped<IChatRepository, ChatRepository>();
builder.Services.AddScoped<IJournalRepository, JournalRepository>();
builder.Services.AddScoped<Noctaris.Repositories.CharacterNoteRepo.ICharacterNoteRepository, Noctaris.Repositories.CharacterNoteRepo.CharacterNoteRepository>();
builder.Services.AddScoped<IMapPinRepository, MapPinRepository>();
builder.Services.AddScoped<ICombatRepository, CombatRepository>();
builder.Services.AddScoped<ILoreRepository, LoreRepository>();
builder.Services.AddScoped<ITimelineRepository, TimelineRepository>();
builder.Services.AddScoped<IEncounterRepository, EncounterRepository>();
builder.Services.AddScoped<IConditionRepository, ConditionRepository>();
builder.Services.AddScoped<IGameSystemRepository, GameSystemRepository>();
builder.Services.AddScoped<IInventoryRepository, InventoryRepository>();

// --- D�pendances Services ---
builder.Services.AddScoped<ICampaignAccessService, CampaignAccessService>();
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<IUserStatusCache, UserStatusCache>();
builder.Services.AddScoped<IAdminService, AdminService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IAccountInvitationService, AccountInvitationService>();
builder.Services.AddScoped<IInstanceSettingsService, InstanceSettingsService>();
builder.Services.AddSingleton<IBootstrapToken, BootstrapToken>();
builder.Services.AddScoped<IWorldService, WorldService>();
builder.Services.AddScoped<ICampaignService, CampaignService>();
builder.Services.AddScoped<ICampaignInvitationService, CampaignInvitationService>();
builder.Services.AddScoped<ICharacterService, CharacterService>();
builder.Services.AddScoped<ICharacterSheetService, CharacterSheetService>();
builder.Services.AddScoped<ICharacterFolderService, CharacterFolderService>();
builder.Services.AddScoped<CharacterBroadcaster>();
builder.Services.AddScoped<PlayersViews>();
builder.Services.AddScoped<ICharacterViewResolver, CharacterViewResolver>();
builder.Services.AddScoped<ICharacterSharingService, CharacterSharingService>();
builder.Services.AddScoped<ICharacterTypeService, CharacterTypeService>();
builder.Services.AddScoped<IMediaService, MediaService>();
builder.Services.AddStorage();
builder.Services.AddScoped<IMapService, MapService>();
builder.Services.AddScoped<IPortalService, PortalService>();
builder.Services.AddScoped<IWallService, WallService>();
builder.Services.AddScoped<IRoofService, RoofService>();
builder.Services.AddScoped<ILightService, LightService>();
builder.Services.AddScoped<IMapExportService, MapExportService>();
builder.Services.AddScoped<MapExporter>();
builder.Services.AddScoped<MapImporter>();
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<IExplorationHistoryService, ExplorationHistoryService>();
builder.Services.AddScoped<IEmailService, EmailService>();
builder.Services.AddScoped<IChatService, ChatService>();
builder.Services.AddScoped<IJournalService, JournalService>();
builder.Services.AddScoped<Noctaris.Services.CharacterNote.ICharacterNoteService, Noctaris.Services.CharacterNote.CharacterNoteService>();
builder.Services.AddScoped<IMapPinService, MapPinService>();
builder.Services.AddScoped<ICombatService, CombatService>();
builder.Services.AddScoped<ICombatHpService, CombatHpService>();
builder.Services.AddScoped<CombatHpVisibility>();
builder.Services.AddScoped<CombatHpMirror>();
builder.Services.AddScoped<CombatInitiative>();
builder.Services.AddScoped<CombatSheetReader>();
builder.Services.AddScoped<ILoreService, LoreService>();
builder.Services.AddScoped<ITimelineService, TimelineService>();
builder.Services.AddScoped<IEncounterService, EncounterService>();
builder.Services.AddScoped<IConditionService, ConditionService>();
builder.Services.AddScoped<IGameSystemDefinitionService, GameSystemDefinitionService>();
builder.Services.AddScoped<IInventoryService, InventoryService>();
builder.Services.AddScoped<IPlaylistRepository, PlaylistRepository>();
builder.Services.AddScoped<IPlaylistService, PlaylistService>();
builder.Services.AddSingleton<IPlaybackStateStore, PlaybackStateStore>();
builder.Services.AddSingleton<IDiceService, DiceService>();
builder.Services.AddScoped<IRealtimeNotifier, RealtimeNotifier>();

// --- Redis + StageSnapshot cache ---
var redisCs = builder.Configuration.GetConnectionString("Redis");
if (!string.IsNullOrWhiteSpace(redisCs))
{
    builder.Services.AddSingleton<IConnectionMultiplexer>(_ => ConnectionMultiplexer.Connect(redisCs));
    builder.Services.AddSingleton<IStageSnapshotCache, RedisStageSnapshotCache>();
}
else
{
    builder.Services.AddSingleton<IStageSnapshotCache, NullStageSnapshotCache>();
}

// --- Systèmes de jeu ---
builder.Services.AddSingleton<IGameSystem, SimpleJdrGameSystem>();
builder.Services.AddSingleton<IGameSystem, VestigiaGameSystem>();
builder.Services.AddSingleton<IGameSystem, LesCendresGameSystem>();
builder.Services.AddSingleton<IGameSystem, GenericGameSystem>();
builder.Services.AddSingleton<IGameSystem, Srd5eGameSystem>();
builder.Services.AddSingleton<GameSystemRegistry>();

builder.Services.AddSignalR().AddJsonProtocol(o => {
    o.PayloadSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    o.PayloadSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    o.PayloadSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});

// --- Authentification JWT ---
builder.Services.AddAuthentication(opt =>
{
    opt.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    opt.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(opt =>
{
    opt.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var accessToken = context.Request.Query["access_token"];
            var path = context.HttpContext.Request.Path;
            if (!string.IsNullOrEmpty(accessToken) &&
                (path.StartsWithSegments("/api/hubs/game") || path.StartsWithSegments("/api/media/file")))
                context.Token = accessToken;
            return Task.CompletedTask;
        },
        // A disabled or deleted account loses access at once, not when its JWT expires.
        OnTokenValidated = async context =>
        {
            var claim = context.Principal?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            var status = context.HttpContext.RequestServices.GetRequiredService<IUserStatusCache>();
            if (!Guid.TryParse(claim, out var userId) || !await status.IsActiveAsync(userId))
                context.Fail("Account disabled or deleted.");
        }
    };
    opt.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidIssuer = "Noctaris",
        ValidateAudience = true,
        ValidAudience = "NoctarisAPI",
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(key)
    };
});

builder.Services.AddAuthorization();

// --- Rate limiting ---
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddPolicy("auth-login", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            }));

    options.AddPolicy("auth-forgot-password", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 3,
                Window = TimeSpan.FromHours(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            }));

    // Open registration: each request sends a mail.
    options.AddPolicy("auth-signup", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromHours(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            }));

    options.AddPolicy("auth-bootstrap", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 3,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            }));
});

// --- Swagger / OpenAPI + JWT ---
builder.Services.AddSwaggerGen(c =>
{
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Entrez votre token JWT sous la forme : Bearer {token}"
    });

    c.AddSecurityRequirement(_ => new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecuritySchemeReference("Bearer"),
            new List<string>()
        }
    });
});

// --- Build ---
var app = builder.Build();

// --- Auto-migrations EF Core ---
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<NoctarisContext>();
    db.Database.Migrate();
    // Character types from before per-account types: handed to their owners once.
    await scope.ServiceProvider.GetRequiredService<Noctaris.Repositories.CharacterTypeRepo.ICharacterTypeRepository>()
        .GiveOwnerlessTypesToOwnersAsync();
    // A definition for each game system that has code (a new system needs no migration).
    await scope.ServiceProvider.GetRequiredService<IGameSystemDefinitionService>().EnsureDefinitionsAsync();
    // Space per account: the real size of the files.
    await scope.ServiceProvider.GetRequiredService<IAccountStorage>().RecountAsync();
    // Fresh instance: draw (or read) the first-run token now, so it is in the startup logs.
    await scope.ServiceProvider.GetRequiredService<IAuthService>().BootstrapNeeded();
}

// --- Middleware / Pipeline ---
if (app.Environment.IsDevelopment())
{
    Console.WriteLine("Swagger activ� (mode d�veloppement)");
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Behind the proxy, HTTPS is the proxy's job (Caddy); the API itself only speaks HTTP.
if (trustProxy) app.UseForwardedHeaders();
else app.UseHttpsRedirection();
app.UseCors("AllowFrontend");
// After CORS: error responses must still carry the CORS headers.
app.UseExceptionHandler();
app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<GameHub>("/api/hubs/game");
// Docker health check.
app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));
app.Run();
