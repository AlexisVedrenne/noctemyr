using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;
using Noctaris.Exceptions;

namespace Noctaris.Services.Access
{
    /// <summary>
    /// Single source of truth for "can this user see / run this campaign".
    /// Member = any CampaignUserRole on the campaign, or owner of its world.
    /// Game master = GameMaster role, or owner of its world.
    /// </summary>
    public interface ICampaignAccessService
    {
        Task<bool> IsMemberAsync(Guid campaignId, Guid userId);
        Task<bool> IsGameMasterAsync(Guid campaignId, Guid userId);
        Task<Guid?> GetCampaignIdForStageAsync(Guid stageId);

        /// <summary>Throws 403 unless the user is a member. Returns whether they are game master.</summary>
        Task<bool> EnsureMemberAsync(Guid campaignId, Guid userId);
        Task EnsureGameMasterAsync(Guid campaignId, Guid userId);

        /// <summary>Resolves the stage's campaign, throws 404/403 as needed. Returns (campaignId, isGameMaster).</summary>
        Task<(Guid CampaignId, bool IsGameMaster)> EnsureStageMemberAsync(Guid stageId, Guid userId);
        Task<Guid> EnsureStageGameMasterAsync(Guid stageId, Guid userId);

        Task<Guid> EnsureMapGameMasterAsync(Guid mapId, Guid userId);

        // Resource -> stage resolvers (404 when the resource does not exist).
        Task<Guid> GetStageIdForWallAsync(Guid wallId);
        Task<Guid> GetStageIdForLightAsync(Guid lightId);
        Task<Guid> GetStageIdForPortalAsync(Guid portalId);

        /// <summary>Throws 403 unless the user is GM of the token's campaign or owns the token's character.
        /// Players also need the campaign to be Active (map action), and for a move
        /// (<paramref name="isMove"/>) the campaign setting "players can move tokens".</summary>
        Task EnsureCanControlTokenAsync(Guid tokenId, Guid userId, bool isMove = false);
        /// <summary>GM of the token's campaign (deleting a token), else 403.</summary>
        Task EnsureTokenGameMasterAsync(Guid tokenId, Guid userId);

        /// <summary>Throws 403 unless the user is GM of the character's campaign or owns the character. Returns the campaign id.
        /// Players are also checked against the campaign status for <paramref name="scope"/>.</summary>
        Task<Guid> EnsureCanControlCharacterAsync(Guid characterId, Guid userId, PlayerActionScope scope = PlayerActionScope.Character);

        /// <summary>Throws 403 when the campaign status forbids this player action. No-op for the GM.</summary>
        Task EnsurePlayerCanActAsync(Guid campaignId, Guid userId, PlayerActionScope scope);

        /// <summary>Throws 403 unless the user is a member of the character's campaign. Returns (campaignId, isGameMaster).</summary>
        Task<(Guid CampaignId, bool IsGameMaster)> EnsureCharacterMemberAsync(Guid characterId, Guid userId);

        Task<Guid> GetCampaignIdForPlaylistAsync(Guid playlistId);
        Task<Guid> GetCampaignIdForTrackAsync(Guid trackId);
        Task<Guid> GetStageIdForPinAsync(Guid pinId);
        Task<Guid> GetCampaignIdForCharacterFolderAsync(Guid folderId);
    }

    public class CampaignAccessService : ICampaignAccessService
    {
        private readonly NoctarisContext _context;

        public CampaignAccessService(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<bool> IsMemberAsync(Guid campaignId, Guid userId)
        {
            return await _context.CampaignRoles.AnyAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                || await IsWorldOwnerAsync(campaignId, userId);
        }

        public async Task<bool> IsGameMasterAsync(Guid campaignId, Guid userId)
        {
            return await _context.CampaignRoles.AnyAsync(r =>
                       r.CampaignId == campaignId && r.UserId == userId && r.Name == CampaignRole.GameMaster)
                || await IsWorldOwnerAsync(campaignId, userId);
        }

        public async Task<Guid?> GetCampaignIdForStageAsync(Guid stageId)
        {
            return await _context.MapStages
                .Where(s => s.Id == stageId)
                .Select(s => (Guid?)s.Map.Campaign.Id)
                .SingleOrDefaultAsync();
        }

        public async Task<bool> EnsureMemberAsync(Guid campaignId, Guid userId)
        {
            if (await IsGameMasterAsync(campaignId, userId)) return true;
            if (await IsMemberAsync(campaignId, userId)) return false;
            throw new AppException("Accès refusé à cette campagne.", 403);
        }

        public async Task EnsureGameMasterAsync(Guid campaignId, Guid userId)
        {
            if (!await IsGameMasterAsync(campaignId, userId))
                throw new AppException("Action réservée au MJ de la campagne.", 403);
        }

        public async Task<(Guid CampaignId, bool IsGameMaster)> EnsureStageMemberAsync(Guid stageId, Guid userId)
        {
            var campaignId = await GetCampaignIdForStageAsync(stageId)
                ?? throw new AppException("Scène introuvable.", 404);
            var isGm = await EnsureMemberAsync(campaignId, userId);
            return (campaignId, isGm);
        }

        public async Task<Guid> EnsureStageGameMasterAsync(Guid stageId, Guid userId)
        {
            var campaignId = await GetCampaignIdForStageAsync(stageId)
                ?? throw new AppException("Scène introuvable.", 404);
            await EnsureGameMasterAsync(campaignId, userId);
            return campaignId;
        }

        public async Task<Guid> EnsureMapGameMasterAsync(Guid mapId, Guid userId)
        {
            var campaignId = await _context.Maps
                .Where(m => m.Id == mapId)
                .Select(m => (Guid?)m.Campaign.Id)
                .SingleOrDefaultAsync()
                ?? throw new AppException("Carte introuvable.", 404);
            await EnsureGameMasterAsync(campaignId, userId);
            return campaignId;
        }

        public async Task<Guid> GetStageIdForWallAsync(Guid wallId)
            => await _context.Walls.Where(w => w.Id == wallId).Select(w => (Guid?)w.MapStageId).SingleOrDefaultAsync()
               ?? throw new AppException("Mur introuvable.", 404);

        public async Task<Guid> GetStageIdForLightAsync(Guid lightId)
            => await _context.LightSources.Where(l => l.Id == lightId).Select(l => (Guid?)l.MapStageId).SingleOrDefaultAsync()
               ?? throw new AppException("Lumière introuvable.", 404);

        public async Task<Guid> GetStageIdForPortalAsync(Guid portalId)
            => await _context.StagePortals.Where(p => p.Id == portalId).Select(p => (Guid?)p.SourceStageId).SingleOrDefaultAsync()
               ?? throw new AppException("Portail introuvable.", 404);

        public async Task EnsureCanControlTokenAsync(Guid tokenId, Guid userId, bool isMove = false)
        {
            var token = await _context.Tokens
                .Where(t => t.Id == tokenId)
                .Select(t => new { CampaignId = t.Stage.Map.Campaign.Id, OwnerId = (Guid?)t.Character.Owner!.Id })
                .SingleOrDefaultAsync()
                ?? throw new AppException("Jeton introuvable.", 404);

            if (await IsGameMasterAsync(token.CampaignId, userId)) return;
            if (token.OwnerId == userId && await IsMemberAsync(token.CampaignId, userId))
            {
                await EnsureStatusAllowsAsync(token.CampaignId, PlayerActionScope.Map);
                if (isMove) await EnsurePlayersCanMoveTokensAsync(token.CampaignId);
                return;
            }
            throw new AppException("Vous ne contrôlez pas ce jeton.", 403);
        }

        public async Task EnsureTokenGameMasterAsync(Guid tokenId, Guid userId)
        {
            var campaignId = await _context.Tokens
                .Where(t => t.Id == tokenId)
                .Select(t => (Guid?)t.Stage.Map.Campaign.Id)
                .SingleOrDefaultAsync()
                ?? throw new AppException("Jeton introuvable.", 404);
            if (!await IsGameMasterAsync(campaignId, userId))
                throw new AppException("Seul le MJ peut retirer un jeton de la carte.", 403);
        }

        public async Task<Guid> EnsureCanControlCharacterAsync(Guid characterId, Guid userId, PlayerActionScope scope = PlayerActionScope.Character)
        {
            var c = await FetchCharacterLinksAsync(characterId);
            if (await IsGameMasterAsync(c.CampaignId, userId)) return c.CampaignId;
            if (c.OwnerId == userId && await IsMemberAsync(c.CampaignId, userId))
            {
                await EnsureStatusAllowsAsync(c.CampaignId, scope);
                return c.CampaignId;
            }
            throw new AppException("Vous ne contrôlez pas ce personnage.", 403);
        }

        public async Task EnsurePlayerCanActAsync(Guid campaignId, Guid userId, PlayerActionScope scope)
        {
            if (await IsGameMasterAsync(campaignId, userId)) return;
            await EnsureStatusAllowsAsync(campaignId, scope);
        }

        private async Task EnsurePlayersCanMoveTokensAsync(Guid campaignId)
        {
            var json = await _context.Campaigns.Where(c => c.Id == campaignId).Select(c => c.SettingsJson).SingleAsync();
            if (!Helpers.CampaignSettingsHelper.Parse(json).Permissions.PlayersCanMoveTokens)
                throw new AppException("Le MJ a désactivé le déplacement des jetons par les joueurs.", 403);
        }

        private async Task EnsureStatusAllowsAsync(Guid campaignId, PlayerActionScope scope)
        {
            if (scope == PlayerActionScope.None) return;
            var status = await _context.Campaigns.Where(c => c.Id == campaignId).Select(c => c.Status).SingleAsync();
            CampaignPlayState.EnsurePlayerCanAct(status, scope);
        }

        public async Task<(Guid CampaignId, bool IsGameMaster)> EnsureCharacterMemberAsync(Guid characterId, Guid userId)
        {
            var c = await FetchCharacterLinksAsync(characterId);
            var isGm = await EnsureMemberAsync(c.CampaignId, userId);
            return (c.CampaignId, isGm);
        }

        public async Task<Guid> GetCampaignIdForPlaylistAsync(Guid playlistId)
            => await _context.Playlists.Where(p => p.Id == playlistId).Select(p => (Guid?)p.CampaignId).SingleOrDefaultAsync()
               ?? throw new AppException("Playlist introuvable.", 404);

        public async Task<Guid> GetCampaignIdForTrackAsync(Guid trackId)
            => await _context.PlaylistTracks.Where(t => t.Id == trackId).Select(t => (Guid?)t.Playlist.CampaignId).SingleOrDefaultAsync()
               ?? throw new AppException("Piste introuvable.", 404);

        public async Task<Guid> GetStageIdForPinAsync(Guid pinId)
            => await _context.MapPins.Where(p => p.Id == pinId).Select(p => (Guid?)p.MapStageId).SingleOrDefaultAsync()
               ?? throw new AppException("Épingle introuvable.", 404);

        public async Task<Guid> GetCampaignIdForCharacterFolderAsync(Guid folderId)
            => await _context.CharacterFolders.Where(f => f.Id == folderId).Select(f => (Guid?)f.CampaignId).SingleOrDefaultAsync()
               ?? throw new AppException("Dossier introuvable.", 404);

        private async Task<(Guid CampaignId, Guid? OwnerId)> FetchCharacterLinksAsync(Guid characterId)
        {
            var c = await _context.Characters
                .Where(ch => ch.Id == characterId)
                .Select(ch => new { CampaignId = ch.Campaign.Id, OwnerId = (Guid?)ch.Owner!.Id })
                .SingleOrDefaultAsync()
                ?? throw new AppException("Personnage introuvable.", 404);
            return (c.CampaignId, c.OwnerId);
        }

        private Task<bool> IsWorldOwnerAsync(Guid campaignId, Guid userId)
        {
            return _context.Campaigns.AnyAsync(c => c.Id == campaignId && c.World.Owner.Id == userId);
        }
    }
}
