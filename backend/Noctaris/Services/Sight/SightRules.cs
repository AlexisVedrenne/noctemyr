namespace Noctaris.Services.Sight
{
    /// <summary>
    /// Which tokens a player may know about. **Same rules as the page** (frontend/src/pixi/tokenSight.ts, checked
    /// against each other by tests/integration/sight.mjs): change both together. Two differences, on purpose:
    /// - every token of the player counts (the page narrows to the selected one, which the server does not know);
    /// - ranges are one cell longer, so that a token is already there when the player's next step reveals it.
    ///   The walls have no margin: nothing is ever sent through a closed door.
    /// </summary>
    public static class SightRules
    {
        public const double MarginCells = 1;

        public static HashSet<Guid> VisibleTo(StageScene scene, Guid userId)
        {
            var own = scene.Tokens.Values.Where(t => t.OwnerId == userId).ToList();
            var viewers = own.Where(t => t.VisionCells > 0).ToList();
            var walls = scene.Walls.Values.ToArray();
            var visible = own.Select(t => t.Id).ToHashSet();

            foreach (var target in scene.Tokens.Values)
            {
                if (visible.Contains(target.Id)) continue;
                bool seen;
                // A lit token with a visibility range: from that close only, whatever the vision. Half a cell more
                // for the diagonal neighbours.
                if (target.LightCapCells > 0) seen = own.Any(v => Sees(v, target, target.LightCapCells + 0.5));
                // No token on this level: with the fog, only the players' tokens; without, the table plays without vision.
                else if (own.Count == 0) seen = !scene.FogEnabled || target.OwnerId != null;
                // A token without vision set sees everything.
                else if (viewers.Count < own.Count) seen = true;
                else seen = viewers.Any(v => Sees(v, target, v.VisionCells));
                if (seen) visible.Add(target.Id);
            }
            return visible;

            bool Sees(SightToken viewer, SightToken target, double cells)
            {
                var half = scene.GridSize / 2;
                var (vx, vy, tx, ty) = (viewer.X + half, viewer.Y + half, target.X + half, target.Y + half);
                var (dx, dy) = (tx - vx, ty - vy);
                var range = (cells + MarginCells) * scene.GridSize;
                return dx * dx + dy * dy <= range * range && !IsOccluded(vx, vy, tx, ty, walls);
            }
        }

        /// <summary>A wall stands between the two points (isVisionOccluded in visionRaycasting.ts).</summary>
        public static bool IsOccluded(double vx, double vy, double tx, double ty, SightWall[] walls)
        {
            var (dx, dy) = (tx - vx, ty - vy);
            var dist = Math.Sqrt(dx * dx + dy * dy);
            if (dist < 1e-6) return false;
            dx /= dist;
            dy /= dist;
            foreach (var w in walls)
            {
                var (ex, ey) = (w.X2 - w.X1, w.Y2 - w.Y1);
                var det = dx * ey - dy * ex;
                if (Math.Abs(det) < 1e-10) continue;
                var (fx, fy) = (w.X1 - vx, w.Y1 - vy);
                var t = (fx * ey - fy * ex) / det;
                var u = (fx * dy - fy * dx) / det;
                if (t >= 1e-10 && u is >= 0 and <= 1 && t < dist - 1) return true;
            }
            return false;
        }
    }
}
