namespace Noctaris.Entities
{
    public class MapStage
    {
        public Guid Id { get; set; }

        // --- Informations de base ---
        public string Name { get; set; } = string.Empty;
        public int Width { get; set; } = 0;
        public int Height { get; set; } = 0;
        public int Level { get; set; } = 0;

        // --- Relations ---
        public Map Map { get; set; } = null!;
        public ICollection<Token> Tokens { get; set; } = new List<Token>();
        public ICollection<StagePortal> Portals { get; set; } = new List<StagePortal>();
        public ICollection<Wall> Walls { get; set; } = new List<Wall>();
        public ICollection<Roof> Roofs { get; set; } = new List<Roof>();
        public ICollection<LightSource> LightSources { get; set; } = new List<LightSource>();

        // --- Média ---
        public Guid? MediaFileId { get; set; }

        // --- Lumière globale ---
        public bool GlobalLightEnabled { get; set; } = false;
        public double GlobalLightIntensity { get; set; } = 1;
        public string GlobalLightColor { get; set; } = "#ffffff";
        public double GlobalLightAngle { get; set; } = 360;

        // --- Ambiance visuelle et sonore ---
        public string AmbientColor { get; set; } = "#ffffff";
        public double AmbientBrightness { get; set; } = 1;
        public double AmbientSaturation { get; set; } = 1;
        public double AmbientVolume { get; set; } = 1;

        // --- Brouillard de guerre ---
        public bool FogEnabled { get; set; } = false;
        public bool FogExplorationEnabled { get; set; } = false;
        public double FogUnexploredOpacity { get; set; } = 1.0;  // 0..1
        public double FogExploredOpacity { get; set; } = 0.5;    // 0..1
        public string FogColorHex { get; set; } = "#000000";
        public int FogResolution { get; set; } = 512;

        // --- Cycle jour/nuit ---
        public bool DayNightEnabled { get; set; } = false;
        public float TimeOfDay { get; set; } = 12f;       // 0.0–24.0 heures
        public float DayNightSpeed { get; set; } = 0f;    // 0 = figé, 1 = 1 min jeu / sec réel
        public bool DayNightAffectsVision { get; set; } = false;
        public float NightVisionMultiplier { get; set; } = 0.4f;

        // --- Audio d'ambiance ---
        public Guid? AmbientAudioFileId { get; set; }
        public string? AmbientAudioYoutubeUrl { get; set; }
        public bool AmbientAudioLoop { get; set; } = true;

        // --- Météo ---
        public string WeatherType { get; set; } = "none";
        public float WeatherIntensity { get; set; } = 0.5f;
        public bool WeatherSoundEnabled { get; set; } = true;
        public float WeatherSoundVolume { get; set; } = 0.5f;
        public float? WeatherWindAngle { get; set; } = null;

        // --- Nuages (ombres qui traversent la carte) ---
        /// <summary>0 = pas de nuages, 1 = ciel très chargé.</summary>
        public float CloudDensity { get; set; } = 0f;
        /// <summary>0 = immobiles, 1 = rapides.</summary>
        public float CloudSpeed { get; set; } = 0.5f;

        // --- Point d'apparition joueurs ---
        public float SpawnPointX { get; set; } = 0;
        public float SpawnPointY { get; set; } = 0;

        // --- Métadonnées ---
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }

}
