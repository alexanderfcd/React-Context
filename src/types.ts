/**
 * Optional registry of state names and their types. Augment it to get
 * type-checked names and values across the whole API:
 *
 * ```ts
 * declare module "react-usectx" {
 *   interface GlobalStateMap { user: { name: string } | null }
 * }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- augmented by consumers
export interface GlobalStateMap {}

/** A state name declared in `GlobalStateMap`. */
export type RegisteredName = keyof GlobalStateMap & string;

/**
 * Accepts any string except names declared in `GlobalStateMap`, so that a
 * declared name can never silently fall back to the untyped signatures.
 */
export type UnregisteredName<N extends string> = N &
  (N extends RegisteredName ? never : unknown);

/** Either the next state, or a function deriving it from the latest state. */
export type StateUpdate<S> = S | ((previous: S) => S);

export type StateSetter<S> = (update: StateUpdate<S>) => void;

export type StateSubscriber<S> = (state: S) => void;

export type StateSelector<S, R> = (state: S) => R;

export interface CreateContextOptions {
  /**
   * Maximum number of history entries, including the current state, so
   * `historySize: 10` allows nine undo steps. Defaults to 999.
   */
  historySize?: number;
}

export interface ScopeOptions extends CreateContextOptions {
  /** Initial states by name. They win over an `initialState` given to a hook. */
  initialState?: Record<string, unknown>;
}

/** Kept for source compatibility; prefer `StateSubscriber`. */
export type eventHandlers = Array<StateSubscriber<unknown>>;

/** Kept for source compatibility; states may be any JavaScript value. */
export type state =
  | { [key: string]: unknown }
  | Array<unknown>
  | string
  | number
  | boolean
  | null
  | undefined;
