/** Panel open in the side rail of the game. */
export type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'rules' | 'combat' | 'encounter' | 'chat' | 'playlist' | null;

/** `ready` once the campaign and the user's role are known; otherwise a full screen says why. */
export type GameLoadStatus = 'loading' | 'ready' | 'error' | 'forbidden';
