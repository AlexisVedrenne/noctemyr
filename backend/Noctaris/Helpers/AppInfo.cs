namespace Noctaris.Helpers
{
    /// <summary>What the instance calls itself in front of people. Same name as `productName` in frontend/package.json.</summary>
    public static class AppInfo
    {
        // The JWT issuer and audience keep their own fixed value: changing them signs everybody out.
        public const string Name = "Noctaris";
    }
}
