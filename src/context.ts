"use client";

import {
  createContext,
  createElement,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from "react";
import type { CreateContext } from "./create-context.js";
import { globalScope, type ScopeEntry, type StateScope } from "./scope.js";
import { createSelection } from "./selection.js";
import type {
  GlobalStateMap,
  RegisteredName,
  StateSelector,
  StateSetter,
  UnregisteredName,
} from "./types.js";

/** What `useGlobalState` returns: state, setter, undo, redo and the store. */
export type StateTuple<S> = [
  state: S,
  setState: StateSetter<S>,
  undo: () => void,
  redo: () => void,
  api: CreateContext<S>,
];

const ScopeContext = createContext<StateScope>(globalScope);

export interface StateScopeProviderProps {
  scope: StateScope;
  children?: ReactNode;
}

/** Makes the hooks of all components below use `scope`. */
export function StateScopeProvider({
  scope,
  children,
}: StateScopeProviderProps): ReactElement {
  return createElement(ScopeContext.Provider, { value: scope }, children);
}

/** The scope of the nearest provider, or the global one. */
export function useScope(): StateScope {
  return useContext(ScopeContext);
}

function useEntryState(entry: ScopeEntry): unknown {
  return useSyncExternalStore(
    entry.subscribe,
    entry.getSnapshot,
    entry.getServerSnapshot
  );
}

/**
 * Returns the setter of a state in the global scope. This is not a hook: it
 * works anywhere, but cannot see a `StateScopeProvider`.
 */
export function updateCtx<N extends RegisteredName>(
  name: N,
  initialState?: GlobalStateMap[N]
): StateSetter<GlobalStateMap[N]>;
export function updateCtx<S = unknown, N extends string = string>(
  name: UnregisteredName<N>,
  initialState?: S
): StateSetter<S>;
export function updateCtx(
  name: string,
  initialState?: unknown
): StateSetter<unknown> {
  return globalScope.resolve(name, initialState).commit;
}

function useCtxValue<N extends RegisteredName>(name: N): GlobalStateMap[N];
function useCtxValue<Snapshot, N extends string = string>(
  name: UnregisteredName<N>
): Snapshot;
function useCtxValue(name: string): unknown {
  return useEntryState(useScope().resolve(name));
}

/** Subscribes to a state. Despite its name this is a hook. */
export { useCtxValue as getCtx };

/** Subscribes to a state, creating it with `initialState` on first access. */
export function useCtx<N extends RegisteredName>(
  name: N,
  initialState?: GlobalStateMap[N]
): StateTuple<GlobalStateMap[N]>;
export function useCtx<S, N extends string = string>(
  name: UnregisteredName<N>,
  initialState: S
): StateTuple<S>;
export function useCtx<S = unknown, N extends string = string>(
  name: UnregisteredName<N>
): StateTuple<S | null>;
export function useCtx(
  name: string,
  initialState?: unknown
): StateTuple<unknown> {
  const entry = useScope().resolve(name, initialState);
  return [
    useEntryState(entry),
    entry.commit,
    entry.undo,
    entry.redo,
    entry.store,
  ];
}

/**
 * Subscribes to a value derived from a state. The selector must be pure; it
 * runs again only when the state or the selector itself changes.
 *
 * With `useCache`, components passing the same selector function also share
 * its result instead of each computing their own.
 */
export function useReducer<N extends RegisteredName, R>(
  name: N,
  selector: StateSelector<GlobalStateMap[N], R>,
  useCache?: boolean
): R;
export function useReducer<
  R,
  // The parameter of an unannotated selector has always been `any`.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  S = any,
  N extends string = string,
>(
  name: UnregisteredName<N>,
  selector: StateSelector<S, R>,
  useCache?: boolean
): R;
export function useReducer(
  name: string,
  selector: StateSelector<unknown, unknown>,
  useCache: boolean = false
): unknown {
  const entry = useScope().resolve(name);
  const selection = useMemo(
    () =>
      useCache
        ? entry.sharedSelection(selector)
        : createSelection(entry, selector),
    [entry, selector, useCache]
  );
  return useSyncExternalStore(
    entry.subscribe,
    selection.getSnapshot,
    selection.getServerSnapshot
  );
}

/**
 * Returns the store behind a state in the global scope. This is not a hook: it
 * works anywhere, but cannot see a `StateScopeProvider`.
 */
export function stateApi<N extends RegisteredName>(
  name: N
): CreateContext<GlobalStateMap[N]>;
export function stateApi<S = unknown, N extends string = string>(
  name: UnregisteredName<N>
): CreateContext<S>;
export function stateApi(name: string): CreateContext {
  return globalScope.resolve(name).store;
}

/** Like `stateApi`, for the current scope. Does not subscribe. */
export function useStateApi<N extends RegisteredName>(
  name: N,
  initialState?: GlobalStateMap[N]
): CreateContext<GlobalStateMap[N]>;
export function useStateApi<S = unknown, N extends string = string>(
  name: UnregisteredName<N>,
  initialState?: S
): CreateContext<S>;
export function useStateApi(
  name: string,
  initialState?: unknown
): CreateContext {
  return useScope().resolve(name, initialState).store;
}
