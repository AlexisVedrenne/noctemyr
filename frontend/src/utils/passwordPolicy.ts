// Mirror of the server rule (Helpers/StrongPasswordAttribute.cs): keep both in sync.
export const PASSWORD_RULES = [
  { key: 'length', test: (p: string) => p.length >= 12 },
  { key: 'upper', test: (p: string) => /[A-Z]/.test(p) },
  { key: 'digit', test: (p: string) => /[0-9]/.test(p) },
  { key: 'special', test: (p: string) => /[!@#$%^&*()\-_=+[\]{}|;:',.<>?/\\]/.test(p) },
] as const;

export function isStrongPassword(password: string | null | undefined): boolean {
  const p = password ?? '';
  return PASSWORD_RULES.every((r) => r.test(p));
}
