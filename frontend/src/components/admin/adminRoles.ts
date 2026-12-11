import type { AdminUserDto } from 'src/interfaces/api/admin/adminDto';

/** The three account roles, highest first. Ids = the server seed (NoctarisContext). */
export type AccountRole = 'SuperAdmin' | 'Admin' | 'Player';

export const ROLE_CHOICES: readonly { name: AccountRole; id: string; icon: string }[] = [
  { name: 'Player', id: '33333333-3333-3333-3333-333333333333', icon: 'mdi-account-outline' },
  { name: 'Admin', id: '22222222-2222-2222-2222-222222222222', icon: 'mdi-shield-half-full' },
  { name: 'SuperAdmin', id: '11111111-1111-1111-1111-111111111111', icon: 'mdi-shield-crown-outline' },
];

const ROLE_ORDER: readonly AccountRole[] = ['SuperAdmin', 'Admin', 'Player'];
export const ROLES_HIGH_FIRST = ROLE_ORDER;

/** One role per account; an old account with several shows its highest. */
export function primaryRole(user: AdminUserDto): AccountRole {
  return ROLE_ORDER.find((r) => user.roles.some((ur) => ur.name === r)) ?? 'Player';
}

export function roleId(name: AccountRole): string {
  return ROLE_CHOICES.find((r) => r.name === name)?.id ?? '';
}

/** Chip class of a role (seuil.css): gold for the super-admin, blue for an admin. */
export function roleChip(name: string): string {
  if (name === 'SuperAdmin') return 'seuil-chip--gm';
  if (name === 'Admin') return 'seuil-chip--prep';
  return 'seuil-chip--player';
}

export function formatDateTime(iso: string, locale: string): string {
  return new Date(iso).toLocaleString(locale === 'en' ? 'en-GB' : 'fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}
