using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Serialization;
using Noctaris.Entities;

namespace Noctaris.Services.MapExport
{
    /// <summary>Content of an exported ZIP: its JSON files and how they are read and written.</summary>
    internal static class MapArchive
    {
        private static readonly JsonSerializerOptions _json = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            WriteIndented = false,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        };

        public static async Task WriteJson<T>(ZipArchive zip, string name, T data)
        {
            var entry = zip.CreateEntry(name, CompressionLevel.Optimal);
            await using var stream = entry.Open();
            await JsonSerializer.SerializeAsync(stream, data, _json);
        }

        public static async Task<T?> ReadJson<T>(ZipArchive zip, string name)
        {
            var entry = zip.GetEntry(name);
            if (entry == null) return default;
            using var stream = entry.Open();
            return await JsonSerializer.DeserializeAsync<T>(stream, _json);
        }
    }

    internal sealed record ExportManifest(string Version, DateTime ExportedAt, List<Guid> Maps);

    // Sync flags default to false for archives exported before they existed.
    internal sealed record ExportMap(
        Guid Id, string Name, string Description, int GridSize, bool ShowGrid,
        bool SyncWeather = false, bool SyncDayNight = false);

    internal sealed record ExportStage(
        Guid Id, Guid MapId, string Name, int Width, int Height, int Level,
        Guid? MediaFileId, Guid? AmbientAudioFileId, string? AmbientAudioYoutubeUrl, bool AmbientAudioLoop,
        bool GlobalLightEnabled, double GlobalLightIntensity, string GlobalLightColor, double GlobalLightAngle,
        string AmbientColor, double AmbientBrightness, double AmbientSaturation, double AmbientVolume,
        bool FogEnabled, bool FogExplorationEnabled, double FogUnexploredOpacity, double FogExploredOpacity,
        string FogColorHex, int FogResolution,
        bool DayNightEnabled, float TimeOfDay, float DayNightSpeed, bool DayNightAffectsVision, float NightVisionMultiplier,
        string WeatherType, float WeatherIntensity, bool WeatherSoundEnabled, float WeatherSoundVolume, float? WeatherWindAngle,
        float? CloudDensity, float? CloudSpeed,
        float SpawnPointX, float SpawnPointY)
    {
        public static ExportStage From(MapStage s, Guid mapId) => new(
            Id: s.Id, MapId: mapId, Name: s.Name,
            Width: s.Width, Height: s.Height, Level: s.Level,
            MediaFileId: s.MediaFileId, AmbientAudioFileId: s.AmbientAudioFileId,
            AmbientAudioYoutubeUrl: s.AmbientAudioYoutubeUrl, AmbientAudioLoop: s.AmbientAudioLoop,
            GlobalLightEnabled: s.GlobalLightEnabled, GlobalLightIntensity: s.GlobalLightIntensity,
            GlobalLightColor: s.GlobalLightColor, GlobalLightAngle: s.GlobalLightAngle,
            AmbientColor: s.AmbientColor, AmbientBrightness: s.AmbientBrightness,
            AmbientSaturation: s.AmbientSaturation, AmbientVolume: s.AmbientVolume,
            FogEnabled: s.FogEnabled, FogExplorationEnabled: s.FogExplorationEnabled,
            FogUnexploredOpacity: s.FogUnexploredOpacity, FogExploredOpacity: s.FogExploredOpacity,
            FogColorHex: s.FogColorHex, FogResolution: s.FogResolution,
            DayNightEnabled: s.DayNightEnabled, TimeOfDay: s.TimeOfDay,
            DayNightSpeed: s.DayNightSpeed, DayNightAffectsVision: s.DayNightAffectsVision,
            NightVisionMultiplier: s.NightVisionMultiplier,
            WeatherType: s.WeatherType, WeatherIntensity: s.WeatherIntensity,
            WeatherSoundEnabled: s.WeatherSoundEnabled, WeatherSoundVolume: s.WeatherSoundVolume,
            WeatherWindAngle: s.WeatherWindAngle,
            CloudDensity: s.CloudDensity, CloudSpeed: s.CloudSpeed,
            SpawnPointX: s.SpawnPointX, SpawnPointY: s.SpawnPointY
        );

        /// <summary>New level of an imported map; its files are the copies in <paramref name="mediaRemap"/>.</summary>
        public MapStage ToEntity(Guid id, Map map, Dictionary<Guid, Guid> mediaRemap) => new()
        {
            Id = id,
            Name = Name,
            Width = Width,
            Height = Height,
            Level = Level,
            Map = map,
            MediaFileId = MediaFileId.HasValue && mediaRemap.TryGetValue(MediaFileId.Value, out var mfId) ? mfId : null,
            AmbientAudioFileId = AmbientAudioFileId.HasValue && mediaRemap.TryGetValue(AmbientAudioFileId.Value, out var afId) ? afId : null,
            AmbientAudioYoutubeUrl = AmbientAudioYoutubeUrl,
            AmbientAudioLoop = AmbientAudioLoop,
            GlobalLightEnabled = GlobalLightEnabled,
            GlobalLightIntensity = GlobalLightIntensity,
            GlobalLightColor = GlobalLightColor,
            GlobalLightAngle = GlobalLightAngle,
            AmbientColor = AmbientColor,
            AmbientBrightness = AmbientBrightness,
            AmbientSaturation = AmbientSaturation,
            AmbientVolume = AmbientVolume,
            FogEnabled = FogEnabled,
            FogExplorationEnabled = FogExplorationEnabled,
            FogUnexploredOpacity = FogUnexploredOpacity,
            FogExploredOpacity = FogExploredOpacity,
            FogColorHex = FogColorHex,
            FogResolution = FogResolution,
            DayNightEnabled = DayNightEnabled,
            TimeOfDay = TimeOfDay,
            DayNightSpeed = DayNightSpeed,
            DayNightAffectsVision = DayNightAffectsVision,
            NightVisionMultiplier = NightVisionMultiplier,
            WeatherType = WeatherType,
            WeatherIntensity = WeatherIntensity,
            WeatherSoundEnabled = WeatherSoundEnabled,
            WeatherSoundVolume = WeatherSoundVolume,
            WeatherWindAngle = WeatherWindAngle,
            // Older archives have no clouds.
            CloudDensity = Math.Clamp(CloudDensity ?? 0f, 0f, 1f),
            CloudSpeed = Math.Clamp(CloudSpeed ?? 0.5f, 0f, 1f),
            SpawnPointX = SpawnPointX,
            SpawnPointY = SpawnPointY,
        };
    }

    internal sealed record ExportWall(
        Guid Id, Guid MapStageId, float X1, float Y1, float X2, float Y2,
        string Type, bool IsDoorOpen, bool IsDoorLocked, string? SoundPreset);

    internal sealed record ExportRoof(Guid MapStageId, List<ExportPoint> Points);

    internal sealed record ExportPoint(float X, float Y);

    internal sealed record ExportLight(
        Guid Id, Guid MapStageId, float PositionX, float PositionY,
        string? Label, string ColorHex, float RangeMeters, float AttenuationMeters,
        float Intensity, string Animation, bool IsActive,
        float? AnimationSpeed, float? AnimationIntensity);

    internal sealed record ExportPortal(
        Guid Id, Guid SourceStageId, Guid TargetStageId,
        float PosX, float PosY, float TargetX, float TargetY,
        Guid? ReturnPortalId, string? Label, string Icon);

    internal sealed record ExportMediaRef(string Filename, string MimeType, string Name);
}
