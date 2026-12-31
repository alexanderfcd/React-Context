import { CreateContext } from "./create-context.js";
import { createSelection, type Selection } from "./selection.js";
import type {
  CreateContextOptions,
  RegisteredName,
  GlobalStateMap,
  ScopeOptions,
  StateSelector,
  UnregisteredName,
} from "./types.js";

/**
 * A store together with the referentially stable functions hooks need.
 * @internal
 */
export class ScopeEntry<S = unknown> {
  readonly commit: CreateContext<S>["commit"];
  readonly undo: () => void;
  readonly redo: () => void;
  readonly subscribe: (onChange: () => void) => () => void;
  readonly getSnapshot: () => S;
  readonly getServerSnapshot: () => S;
  /** Keyed weakly, so results live only as long as their selector. */
  readonly #selections = new WeakMap<
    StateSelector<S, unknown>,
    Selection<unknown>
  >();

  constructor(
    readonly store: CreateContext<S>,
    hydrating: boolean
  ) {
    this.commit = store.commit.bind(store);
    this.undo = store.undo.bind(store);
    this.redo = store.redo.bind(store);
    this.subscribe = store.subscribe.bind(store);
    this.getSnapshot = store.getState.bind(store);
    // React reads the server snapshot both when rendering on the server, where
    // it must be the current state, and when hydrating, where it must be what
    // the server rendered even if the state has changed since.
    const hydrated = store.getState();
    this.getServerSnapshot = hydrating ? () => hydrated : this.getSnapshot;
  }

  /** The selection shared by every caller passing this exact selector. */
  sharedSelection<R>(selector: StateSelector<S, R>): Selection<R> {
    let selection = this.#selections.get(selector) as Selection<R> | undefined;
    if (!selection) {
      selection = createSelection(this, selector);
      this.#selections.set(selector, selection);
    }
    return selection;
  }
}

/** An isolated set of named states. Create one per request or app instance. */
export class StateScope {
  readonly #entries = new Map<string | symbol, ScopeEntry>();
  readonly #initialState: Map<string, unknown>;
  readonly #options: CreateContextOptions;
  readonly #hydrating: boolean;

  /** @internal Use `createScope` or `hydrateScope`. */
  constructor(
    { initialState = {}, ...options }: ScopeOptions,
    hydrating: boolean
  ) {
    this.#initialState = new Map(Object.entries(initialState));
    this.#options = options;
    this.#hydrating = hydrating;
  }

  /** Returns the store called `name`, creating it on first access. */
  stateApi<N extends RegisteredName>(
    name: N,
    initialState?: GlobalStateMap[N]
  ): CreateContext<GlobalStateMap[N]>;
  stateApi<S = unknown, N extends string = string>(
    name: UnregisteredName<N>,
    initialState?: S
  ): CreateContext<S>;
  stateApi(name: string, initialState?: unknown): CreateContext {
    return this.resolve(name, initialState).store;
  }

  has(name: string): boolean {
    return this.#entries.has(toKey(name));
  }

  /**
   * Forgets a store and its history; the next access creates a new one.
   * Components still mounted keep the old store until they render again, so
   * only delete states nothing is using.
   */
  delete(name: string): boolean {
    return this.#entries.delete(toKey(name));
  }

  /** Forgets every store. See `delete`. */
  clear(): void {
    this.#entries.clear();
  }

  /**
   * Current states by name, for `hydrateScope` on the client. Includes initial
   * states nothing has read yet, and leaves out stores never written to.
   */
  dehydrate(): Record<string, unknown> {
    const states = new Map(this.#initialState);
    for (const [name, { store }] of this.#entries) {
      if (typeof name === "string" && store.isInitialized()) {
        states.set(name, store.getState());
      }
    }
    return Object.fromEntries(states);
  }

  /** @internal */
  resolve(name: string, initialState?: unknown): ScopeEntry {
    const key = toKey(name);
    let entry = this.#entries.get(key);
    if (!entry) {
      const declared = typeof key === "string" && this.#initialState.has(key);
      const initial = declared ? this.#initialState.get(key) : initialState;
      const store = new CreateContext(initial, this.#options);
      if (declared) {
        // The constructor reads undefined as "no initial state".
        store.setState(() => initial);
      }
      entry = new ScopeEntry(store, this.#hydrating);
      this.#entries.set(key, entry);
    }
    return entry;
  }
}

/** JavaScript callers may pass names that object keys used to stringify. */
function toKey(name: unknown): string | symbol {
  return typeof name === "symbol" ? name : String(name);
}

/** Creates an isolated scope, for example for one server request. */
export function createScope(options: ScopeOptions = {}): StateScope {
  return new StateScope(options, false);
}

/**
 * Creates the client counterpart of a scope rendered on the server.
 * Hydration always starts from `dehydratedState`, even in components React
 * hydrates after the state has already changed.
 */
export function hydrateScope(
  dehydratedState: Record<string, unknown>,
  options: CreateContextOptions = {}
): StateScope {
  return new StateScope({ ...options, initialState: dehydratedState }, true);
}

/** The scope used wherever no other one is provided. */
export const globalScope: StateScope = createScope();
