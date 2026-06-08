namespace Noctaris.DTOs.Map
{
    public record MapImportResultDto(
        int MapsImported,
        int StagesImported,
        int WallsImported,
        int LightsImported,
        int MediaFilesImported,
        List<string> Warnings
    );
}
