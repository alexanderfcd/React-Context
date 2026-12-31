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
export function createSelection<S, R>(
  source: Source<S>,
  selector: StateSelector<S, R>
): Selection<R> {
  return {
    getSnapshot: rememberLast(source.getSnapshot, selector),
    getServerSnapshot: rememberLast(source.getServerSnapshot, selector),
  };
}

/** Only the latest result is kept, so memory use does not grow with updates. */
function rememberLast<S, R>(
  getState: () => S,
  selector: StateSelector<S, R>
): () => R {
  let last: { state: S; result: R } | undefined;
  return () => {
    const state = getState();
    if (!last || !Object.is(last.state, state)) {
      last = { state, result: selector(state) };
    }
    return last.result;
  };
}
