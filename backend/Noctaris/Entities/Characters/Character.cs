using System.Text.Json.Nodes;

namespace Noctaris.Entities
{
    public class Character : ICharacterSplitFields
    {
        public Guid Id { get; set; }

        // Informations générales
        public string Name { get; set; } = string.Empty;
        public CharacterType Type { get; set; }
        public string Inventory { get; set; } = string.Empty;

        // Relations
        public User? Owner { get; set; }
        public Campaign Campaign { get; set; } = null!;   // Origin campaign
        public ICollection<CampaignCharacter>? CampaignLinks { get; set; }   // Other campaigns it takes part in
        public ICollection<Token>? Tokens { get; set; } = new List<Token>();
        public ICollection<InventoryItem>? InventoryItems { get; set; } = new List<InventoryItem>();

        // Média
        public Guid? MediaFileId { get; set; }        // Image principale
        public Guid? TokenMediaFileId { get; set; }   // Image spécifique pour le jeton
        public Guid? WardrobeFolderId { get; set; }   // Dossier média source des skins de garde-robe

        // Apparence du jeton sur la grille
        public double TokenWidthCells { get; set; } = 1;
        public double TokenHeightCells { get; set; } = 1;
        public double TokenScaleRatio { get; set; } = 1;
        public double TokenOpacity { get; set; } = 1;

        // Vision
        public bool VisionEnabled { get; set; } = false;
        public double VisionRangeMeters { get; set; } = 0;
        public double VisionAngleDeg { get; set; } = 360;
        public string VisionMode { get; set; } = "basic";

        // Lumière
        public bool LightEnabled { get; set; } = false;
        public double LightRangeMeters { get; set; } = 0;
        public double LightAttenuationMeters { get; set; } = 0;
        public double LightAngleDeg { get; set; } = 360;
        public string LightColorHex { get; set; } = "#ffffff";
        public double LightIntensity { get; set; } = 1;
        public string LightAnimation { get; set; } = "none"; // Enum côté TS
        public double LightAnimationSpeed { get; set; } = 0.5; // 0 = en pause, 0,5 = normal, 1 = deux fois plus vite
        public double LightAnimationIntensity { get; set; } = 0.5; // 0 = immobile, 0,5 = normal, 1 = deux fois plus fort
        public double LightVisibilityRange { get; set; } = 0; // Cellules — portée depuis laquelle ce token est visible grâce à sa lumière

        // Lore
        public bool IsLore { get; set; } = false;

        // Affichage
        public bool HideNameForPlayers { get; set; } = false;
        // Boss: a health bar at the top of the screen while one of its tokens is in the combat.
        public bool IsBoss { get; set; } = false;

        // Organisation (dossier optionnel dans la liste des personnages)
        public Guid? FolderId { get; set; }
        public CharacterFolder? Folder { get; set; }

        // Fiche de personnage (JSONB — structure définie par le système de jeu)
        public string? SheetData { get; set; }

        // true  = tous les tokens lisent/écrivent SheetData du personnage (PJ).
        // false = chaque token reçoit sa propre copie à la création (Token.SheetData) — ex. 5 gobelins, 5 fiches.
        public bool TokensShareSheet { get; set; } = true;

        // true  = tous les tokens utilisent l'inventaire du personnage (InventoryItem.TokenId null).
        // false = chaque token a son propre inventaire, copié à la création depuis celui du personnage
        //         (qui sert alors de modèle) — ex. 5 gobelins, 5 sacs.
        public bool TokensShareInventory { get; set; } = true;

        // Métadonnées
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }

}
