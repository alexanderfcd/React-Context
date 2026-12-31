import type { CreateContextOptions, StateSubscriber, StateUpdate } from "./types.js";
export type { CreateContextOptions } from "./types.js";
/**
 * A single observable state with undo/redo history.
 *
 * States are compared with `Object.is` and must be treated as immutable:
 * writing the current value back is a no-op, even if it was mutated in place.
 *
 * Until something is written, `getState()` returns `null` and the history is
 * empty. The first write becomes the baseline that undo cannot go past.
 */
export declare class CreateContext<S = unknown> {
    #private;
    /** `historySize` may be changed at any time; it applies from the next write. */
    settings: CreateContextOptions;
    constructor(initialState?: S, options?: CreateContextOptions);
    /**
     * Registers a handler and returns a function removing that registration.
     * Subscribing the same handler twice makes it run twice.
     */
    subscribe(handler: StateSubscriber<S>): () => void;
    /** Removes the oldest registration of `handler`, if there is one. */
    unsubscribe(handler: StateSubscriber<S>): void;
    /**
     * Writes a state and notifies subscribers. Committing the current state only
     * notifies if an earlier silent `setState` has not been announced yet.
     */
    commit(update: StateUpdate<S>): void;
    /** Writes a state, and its history entry, without notifying subscribers. */
    setState(update: StateUpdate<S>): void;
    getState(): S;
    /** Whether a state, of any value, has ever been written. */
    isInitialized(): boolean;
    undo(): void;
    hasUndo(): boolean;
    redo(): void;
    hasRedo(): boolean;
}
