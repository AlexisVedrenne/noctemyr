namespace Noctaris.GameSystems
{
    public interface IGameSystem
    {
        string Key { get; }
        string Label { get; }
        string? Description { get; }

        /// <summary>
        /// Recalcule les dérivés (pvMax, defense, manaMax...) à partir des stats.
        /// Prend le SheetData courant + un patch JSON partiel, retourne le SheetData complet mis à jour.
        /// </summary>
        string ComputeSheet(string? currentSheetData, string patchJson);

        /// <summary>
        /// Retourne la valeur de défense du personnage (pour les jets d'attaque).
        /// </summary>
        int GetDefense(string sheetData);
    }
}
