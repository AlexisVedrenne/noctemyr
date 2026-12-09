namespace Noctaris.Services.Encounter
{
    /// <summary>
    /// Lays out the tokens of a spawned encounter: whole cells, no overlap, a block as square as possible,
    /// centred on the clicked cell and kept inside the level.
    /// </summary>
    public static class EncounterFormation
    {
        /// <summary>Footprint of a token in whole cells (a token smaller than a cell still takes one).</summary>
        public static int CellsOf(double sizeInCells) => Math.Max(1, (int)Math.Ceiling(sizeInCells - 1e-6));

        /// <summary>
        /// Top-left cell of each footprint (same order as <paramref name="sizes"/>), relative to the block,
        /// and the size of the block. Shelf packing: tallest tokens first, rows as wide as the square root of the area.
        /// </summary>
        public static (List<(int X, int Y)> Cells, int Width, int Height) Pack(IReadOnlyList<(int W, int H)> sizes)
        {
            var cells = new List<(int X, int Y)>(new (int, int)[sizes.Count]);
            if (sizes.Count == 0) return (cells, 0, 0);

            var area = sizes.Sum(s => s.W * s.H);
            var rowWidth = Math.Max(sizes.Max(s => s.W), (int)Math.Ceiling(Math.Sqrt(area)));

            int x = 0, y = 0, rowHeight = 0, width = 0;
            // OrderByDescending is stable: tokens of one entry stay together.
            foreach (var i in Enumerable.Range(0, sizes.Count).OrderByDescending(i => sizes[i].H))
            {
                var (w, h) = sizes[i];
                if (x > 0 && x + w > rowWidth)
                {
                    y += rowHeight;
                    x = 0;
                    rowHeight = 0;
                }
                cells[i] = (x, y);
                x += w;
                width = Math.Max(width, x);
                rowHeight = Math.Max(rowHeight, h);
            }
            return (cells, width, y + rowHeight);
        }

        /// <summary>
        /// First cell of a block of <paramref name="blockCells"/> centred on <paramref name="clickedCell"/>,
        /// moved inside a level of <paramref name="levelCells"/> cells (0 = unknown size, only kept off negative cells).
        /// </summary>
        public static int Place(int clickedCell, int blockCells, int levelCells)
        {
            var start = clickedCell - (blockCells - 1) / 2;
            if (levelCells > 0) start = Math.Min(start, levelCells - blockCells);
            return Math.Max(0, start);
        }
    }
}
