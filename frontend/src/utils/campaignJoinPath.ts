const JOIN = /^\/campaign\/join\/([^/?#]+)/;

/** Address of a campaign invitation inside the app. */
export const campaignJoinPath = (token: string) => `/campaign/join/${encodeURIComponent(token)}`;

/** Token of the campaign invitation a path leads to (the "redirect" of the sign-in page), if it is one. */
export function campaignTokenOf(path: unknown): string | null {
  const raw = typeof path === 'string' ? JOIN.exec(path)?.[1] : undefined;
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}
