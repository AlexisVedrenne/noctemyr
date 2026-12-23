import { inject, provide, type InjectionKey } from 'vue';
import type { GamePageState } from './useGamePage';

const key: InjectionKey<GamePageState> = Symbol('gamePage');

/** Gives the state of the page to its sections (`components/game/page/`). */
export function provideGamePage(state: GamePageState): void {
  provide(key, state);
}

export function injectGamePage(): GamePageState {
  const state = inject(key);
  if (!state) throw new Error('Game section used outside of the game page');
  return state;
}
