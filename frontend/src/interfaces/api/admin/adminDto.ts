import type { RoleDto } from 'src/interfaces/api/user/roleDto';

export interface AdminUserDto {
  id: string;
  pseudo: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: RoleDto[];
  isEnabled: boolean;
  lastLogin: string;
  createdAt: string;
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
