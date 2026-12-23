type Args<F> = Parameters<Extract<F, (...args: never[]) => unknown>>;

/**
 * Events the server sends for a set of handlers: `TokenCreated` calls `onTokenCreated`.
 * `true` passes the arguments as they are; a function fills in the missing ones.
 * Every handler needs its line here, or the type check fails.
 */
export type ServerEvents<H> = {
  [K in keyof H as K extends `on${infer Name}` ? Name : never]-?: true | ((...args: Args<H[K]>) => Args<H[K]>);
};
