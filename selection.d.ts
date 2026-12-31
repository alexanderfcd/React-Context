import type { StateSelector } from "./types.js";
export interface Selection<R> {
    getSnapshot: () => R;
    getServerSnapshot: () => R;
}
interface Source<S> {
    getSnapshot: () => S;
    getServerSnapshot: () => S;
}
/**
 * Derives snapshots that stay referentially stable while the source state does,
 * as `useSyncExternalStore` requires. The two are remembered separately because
 * React alternates between them while hydrating.
 */
export declare function createSelection<S, R>(source: Source<S>, selector: StateSelector<S, R>): Selection<R>;
export {};
