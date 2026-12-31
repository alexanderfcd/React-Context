/**
 * Derives snapshots that stay referentially stable while the source state does,
 * as `useSyncExternalStore` requires. The two are remembered separately because
 * React alternates between them while hydrating.
 */
export function createSelection(source, selector) {
    return {
        getSnapshot: rememberLast(source.getSnapshot, selector),
        getServerSnapshot: rememberLast(source.getServerSnapshot, selector),
    };
}
/** Only the latest result is kept, so memory use does not grow with updates. */
function rememberLast(getState, selector) {
    let last;
    return () => {
        const state = getState();
        if (!last || !Object.is(last.state, state)) {
            last = { state, result: selector(state) };
        }
        return last.result;
    };
}
