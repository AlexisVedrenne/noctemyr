import { getCurrentScope, onScopeDispose } from 'vue';
import type { HubConnection } from '@microsoft/signalr';
import { serverEvents, type Handlers } from './events';

// Internal storage type: handlers are typed through Handlers at the API boundary (add).
type AnyHandler = (...args: unknown[]) => void;
type FillArgs = (...args: unknown[]) => unknown[];

/** Who listens to which server event. Several subscribers per event. */
export class HandlerRegistry {
  private listeners = new Map<keyof Handlers, Set<AnyHandler>>();

  /** Passes every event of the connection on to its subscribers. */
  bind(connection: HubConnection) {
    for (const [name, rule] of Object.entries(serverEvents)) {
      const key = `on${name}` as keyof Handlers;
      const fill = rule === true ? null : (rule as unknown as FillArgs);
      connection.on(name, (...args: unknown[]) => this.emit(key, fill ? fill(...args) : args));
    }
  }

  /**
   * Subscribe to server events. Each handler is added next to the others (it does not replace
   * them). Returns a function that removes exactly these handlers.
   * Called synchronously inside a component setup / effect scope, the handlers are removed
   * automatically when that scope is disposed. Called after an `await` (no active scope),
   * keep the returned function and call it on unmount.
   */
  add(h: Handlers): () => void {
    const added: Array<[keyof Handlers, AnyHandler]> = [];
    for (const key of Object.keys(h) as Array<keyof Handlers>) {
      const fn = h[key] as AnyHandler | undefined;
      if (!fn) continue;
      let set = this.listeners.get(key);
      if (!set) { set = new Set(); this.listeners.set(key, set); }
      set.add(fn);
      added.push([key, fn]);
    }
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      for (const [key, fn] of added) this.listeners.get(key)?.delete(fn);
    };
    if (getCurrentScope()) onScopeDispose(dispose);
    return dispose;
  }

  private emit(key: keyof Handlers, args: unknown[]) {
    const set = this.listeners.get(key);
    if (!set) return;
    // Copy: a handler may unsubscribe while we iterate. One failing handler must not stop the others.
    for (const fn of [...set]) {
      try { fn(...args); } catch (e) { console.error(`[Realtime] handler ${String(key)} failed`, e); }
    }
  }
}
