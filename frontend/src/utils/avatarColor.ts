const AVATAR_COLORS = [
  '#b3261e', '#e55b13', '#d18a47', '#c9a227', '#7da63f',
  '#2d7a6e', '#4a6b9a', '#7b4fa6', '#9a3d6e',
];

/** Stable background color for a letter avatar, picked from the first letter of the name. */
export function avatarColor(name: string): string {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length] ?? '#e55b13';
}
