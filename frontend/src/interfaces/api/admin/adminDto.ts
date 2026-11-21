import type { RoleDto } from 'src/interfaces/api/user/roleDto';

export interface AdminUserDto {
  id: string;
  pseudo: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: RoleDto[];
  isEnabled: boolean;
  /** Null when the user never signed in. */
  lastLogin: string | null;
  createdAt: string;
  ownedWorlds: number;
  ownedCampaigns: number;
  /** Characters of other players in this user's campaigns (deleted with the account). */
  otherPlayersCharacters: number;
}

export interface AdminUpdateUserDto {
  pseudo: string;
  firstName: string;
  lastName: string;
  email: string;
  roleIds: string[];
  isEnabled: boolean;
}

export interface AdminInvitationDto {
  id: string;
  email: string | null;
  assignedRole: string;
  used: boolean;
  expiresAt: string;
  createdAt: string;
  createdByPseudo: string;
  isExpired: boolean;
}
