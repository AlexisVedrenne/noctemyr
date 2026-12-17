using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Map
{
    public class MapStageDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("name")]
        public string? Name { get; set; }

        [JsonPropertyName("width")]
        public int Width { get; set; } = 0;

        [JsonPropertyName("height")]
        public int Height { get; set; } = 0;

        [JsonPropertyName("level")]
        public int Level { get; set; } = 0;

        [JsonPropertyName("tokens")]
        public ICollection<TokenDto>? Tokens { get; set; }

        [JsonPropertyName("mediaFileId")]
        public Guid? MediaFileId { get; set; }

        // --- Lumière globale ---
        [JsonPropertyName("globalLightEnabled")]
        public bool GlobalLightEnabled { get; set; } = false;

        [JsonPropertyName("globalLightIntensity")]
        public double GlobalLightIntensity { get; set; } = 1;

        [JsonPropertyName("globalLightColor")]
        public string GlobalLightColor { get; set; } = "#ffffff";

        [JsonPropertyName("globalLightAngle")]
        public double GlobalLightAngle { get; set; } = 360;

        // --- Ambiance visuelle et sonore ---
        [JsonPropertyName("ambientColor")]
        public string AmbientColor { get; set; } = "#ffffff";

        [JsonPropertyName("ambientBrightness")]
        public double AmbientBrightness { get; set; } = 1;

        [JsonPropertyName("ambientSaturation")]
        public double AmbientSaturation { get; set; } = 1;

        [JsonPropertyName("ambientVolume")]
        public double AmbientVolume { get; set; } = 1;

        // --- Brouillard de guerre ---
        [JsonPropertyName("fogEnabled")]
        public bool FogEnabled { get; set; } = false;

        [JsonPropertyName("fogExplorationEnabled")]
        public bool FogExplorationEnabled { get; set; } = false;

        [JsonPropertyName("fogUnexploredOpacity")]
        public double FogUnexploredOpacity { get; set; } = 1.0;

        [JsonPropertyName("fogExploredOpacity")]
        public double FogExploredOpacity { get; set; } = 0.5;

        [JsonPropertyName("fogColorHex")]
        public string FogColorHex { get; set; } = "#000000";

        [JsonPropertyName("fogResolution")]
        public int FogResolution { get; set; } = 512;

        // --- Cycle jour/nuit ---
        [JsonPropertyName("dayNightEnabled")]
        public bool DayNightEnabled { get; set; } = false;

        [JsonPropertyName("timeOfDay")]
        public float TimeOfDay { get; set; } = 12f;

        [JsonPropertyName("dayNightSpeed")]
        public float DayNightSpeed { get; set; } = 0f;

        [JsonPropertyName("dayNightAffectsVision")]
        public bool DayNightAffectsVision { get; set; } = false;

        [JsonPropertyName("nightVisionMultiplier")]
        public float NightVisionMultiplier { get; set; } = 0.4f;

        // --- Audio d'ambiance ---
        [JsonPropertyName("ambientAudioFileId")]
        public Guid? AmbientAudioFileId { get; set; }

        [JsonPropertyName("ambientAudioYoutubeUrl")]
        public string? AmbientAudioYoutubeUrl { get; set; }

        [JsonPropertyName("ambientAudioLoop")]
        public bool AmbientAudioLoop { get; set; } = true;

        // --- Météo ---
        [JsonPropertyName("weatherType")]
        public string WeatherType { get; set; } = "none";

        [JsonPropertyName("weatherIntensity")]
        public float WeatherIntensity { get; set; } = 0.5f;

        [JsonPropertyName("weatherSoundEnabled")]
        public bool WeatherSoundEnabled { get; set; } = true;

        [JsonPropertyName("weatherSoundVolume")]
        public float WeatherSoundVolume { get; set; } = 0.5f;

        [JsonPropertyName("weatherWindAngle")]
        public float? WeatherWindAngle { get; set; } = null;

        [JsonPropertyName("cloudDensity")]
        public float CloudDensity { get; set; } = 0f;

        [JsonPropertyName("cloudSpeed")]
        public float CloudSpeed { get; set; } = 0.5f;

        // --- Point d'apparition joueurs ---
        [JsonPropertyName("spawnPointX")]
        public float SpawnPointX { get; set; } = 0;

        [JsonPropertyName("spawnPointY")]
        public float SpawnPointY { get; set; } = 0;

        // --- Portails inter-étage ---
        [JsonPropertyName("portals")]
        public ICollection<StagePortalDto> Portals { get; set; } = new List<StagePortalDto>();

        [JsonPropertyName("isActive")]
        public bool IsActive { get; set; } = false;

        // --- Métadonnées ---
        [JsonPropertyName("updatedAt")]
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }


}
