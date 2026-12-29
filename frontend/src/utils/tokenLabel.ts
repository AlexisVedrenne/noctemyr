import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

/**
 * Names shown under the tokens of a stage. A character placed several times gets a number
 * ("Gobelin 1", "Gobelin 2") so its tokens can be told apart. The order follows the token ids
 * (UUID v7, so creation order): every client numbers them the same way. A player does not receive
 * the tokens out of their sight and cannot count them: the server gives the number (`labelNumber`).
 */
export function tokenLabels(tokens: TokenDto[]): Map<string, string> {
  const byCharacter = new Map<string, TokenDto[]>();
  for (const tk of tokens) {
    const key = tk.character?.id ?? tk.id;
    const list = byCharacter.get(key);
    if (list) list.push(tk);
    else byCharacter.set(key, [tk]);
  }
  const labels = new Map<string, string>();
  for (const list of byCharacter.values()) {
    const name = list[0]?.character?.name ?? '';
    if (list.some((tk) => tk.labelNumber)) {
      for (const tk of list) labels.set(tk.id, tk.labelNumber ? `${name} ${tk.labelNumber}` : name);
      continue;
    }
    if (list.length === 1) {
      labels.set(list[0]!.id, name);
      continue;
    }
    [...list].sort((a, b) => a.id.localeCompare(b.id)).forEach((tk, i) => labels.set(tk.id, `${name} ${i + 1}`));
  }
  return labels;
}

/** Label of one token among the tokens of its stage. */
export function tokenLabel(token: TokenDto, stageTokens: TokenDto[]): string {
  return tokenLabels(stageTokens).get(token.id) ?? token.character?.name ?? '';
}
