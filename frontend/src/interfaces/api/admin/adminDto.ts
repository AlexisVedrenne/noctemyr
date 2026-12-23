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
  /** What its files take on the disk. */
  storageUsedBytes: number;
  /** Limit of this account in MB, 0 = none; null = the instance's limit. */
  storageLimitMb: number | null;
}

export interface AdminUpdateUserDto {
  pseudo: string;
  firstName: string;
  lastName: string;
  email: string;
  roleIds: string[];
  isEnabled: boolean;
}

export interface CreateInvitationDto {
  email: string | null;
  assignedRole: string;
  expiresInHours: number;
}

/** emailSent is false when an email was given but could not leave: the invitation exists anyway. */
export interface InvitationCreatedDto {
  token: string;
  link: string;
  emailSent: boolean;
}

export interface AdminInvitationDto {
  id: string;
  email: string | null;
  assignedRole: string;
  used: boolean;
  /** Sign-up token, null once used. */
  token: string | null;
  expiresAt: string;
  createdAt: string;
  createdByPseudo: string;
  isExpired: boolean;
}

/** Settings of the whole instance. mailConfigured is read only. */
export interface InstanceSettingsDto {
  openRegistration: boolean;
  mailConfigured: boolean;
  /** Space of each account in MB, 0 = no limit. */
  accountStorageLimitMb: number;
}
