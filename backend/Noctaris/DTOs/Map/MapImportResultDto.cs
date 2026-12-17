namespace Noctaris.DTOs.Map
{
    public record MapImportResultDto(
        int MapsImported,
        int StagesImported,
        int WallsImported,
        int RoofsImported,
        int LightsImported,
        int MediaFilesImported,
        List<string> Warnings
    );
}
