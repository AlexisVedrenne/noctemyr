using Noctaris.Entities;
using Noctaris.Exceptions;

namespace Noctaris.Services.Access
{
    /// <summary>
    /// What a player (non-GM) is trying to do, to check it against the campaign status.
    /// The GM is never restricted by the status.
    /// </summary>
    public enum PlayerActionScope
    {
        /// <summary>No status check (side effects such as fog exploration).</summary>
        None,
        /// <summary>Own character outside the map: sheet, inventory, wardrobe. Allowed in Preparation and Active.</summary>
        Character,
        /// <summary>Acting on the map: tokens, doors, portals, picking up / giving items. Active only.</summary>
        Map,
    }

    public static class CampaignPlayState
    {
        public static void EnsurePlayerCanAct(CampaignStatus status, PlayerActionScope scope)
        {
            switch (scope)
            {
                case PlayerActionScope.Map when status != CampaignStatus.Active:
                    throw new AppException(MapMessage(status), 403);
                case PlayerActionScope.Character when status is CampaignStatus.Paused or CampaignStatus.Ended:
                    throw new AppException(status == CampaignStatus.Paused
                        ? "La partie est en pause : modification impossible."
                        : "La campagne est terminée : modification impossible.", 403);
            }
        }

        private static string MapMessage(CampaignStatus status) => status switch
        {
            CampaignStatus.Preparation => "La partie est en préparation : action impossible.",
            CampaignStatus.Paused => "La partie est en pause : action impossible.",
            _ => "La campagne est terminée : action impossible.",
        };
    }
}
