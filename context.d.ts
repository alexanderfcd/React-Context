import { type ReactElement, type ReactNode } from "react";
import type { CreateContext } from "./create-context.js";
import { type StateScope } from "./scope.js";
import type { GlobalStateMap, RegisteredName, StateSelector, StateSetter, UnregisteredName } from "./types.js";
/** What `useGlobalState` returns: state, setter, undo, redo and the store. */
export type StateTuple<S> = [
    state: S,
    setState: StateSetter<S>,
    undo: () => void,
    redo: () => void,
    api: CreateContext<S>
];
export interface StateScopeProviderProps {
    scope: StateScope;
    children?: ReactNode;
}
/** Makes the hooks of all components below use `scope`. */
export declare function StateScopeProvider({ scope, children, }: StateScopeProviderProps): ReactElement;
/** The scope of the nearest provider, or the global one. */
export declare function useScope(): StateScope;
/**
 * Returns the setter of a state in the global scope. This is not a hook: it
 * works anywhere, but cannot see a `StateScopeProvider`.
 */
export declare function updateCtx<N extends RegisteredName>(name: N, initialState?: GlobalStateMap[N]): StateSetter<GlobalStateMap[N]>;
export declare function updateCtx<S = unknown, N extends string = string>(name: UnregisteredName<N>, initialState?: S): StateSetter<S>;
declare function useCtxValue<N extends RegisteredName>(name: N): GlobalStateMap[N];
declare function useCtxValue<Snapshot, N extends string = string>(name: UnregisteredName<N>): Snapshot;
/** Subscribes to a state. Despite its name this is a hook. */
export { useCtxValue as getCtx };
/** Subscribes to a state, creating it with `initialState` on first access. */
export declare function useCtx<N extends RegisteredName>(name: N, initialState?: GlobalStateMap[N]): StateTuple<GlobalStateMap[N]>;
export declare function useCtx<S, N extends string = string>(name: UnregisteredName<N>, initialState: S): StateTuple<S>;
export declare function useCtx<S = unknown, N extends string = string>(name: UnregisteredName<N>): StateTuple<S | null>;
/**
 * Subscribes to a value derived from a state. The selector must be pure; it
 * runs again only when the state or the selector itself changes.
 *
 * With `useCache`, components passing the same selector function also share
 * its result instead of each computing their own.
 */
export declare function useReducer<N extends RegisteredName, R>(name: N, selector: StateSelector<GlobalStateMap[N], R>, useCache?: boolean): R;
export declare function useReducer<R, S = any, N extends string = string>(name: UnregisteredName<N>, selector: StateSelector<S, R>, useCache?: boolean): R;
/**
 * Returns the store behind a state in the global scope. This is not a hook: it
 * works anywhere, but cannot see a `StateScopeProvider`.
 */
export declare function stateApi<N extends RegisteredName>(name: N): CreateContext<GlobalStateMap[N]>;
export declare function stateApi<S = unknown, N extends string = string>(name: UnregisteredName<N>): CreateContext<S>;
/** Like `stateApi`, for the current scope. Does not subscribe. */
export declare function useStateApi<N extends RegisteredName>(name: N, initialState?: GlobalStateMap[N]): CreateContext<GlobalStateMap[N]>;
export declare function useStateApi<S = unknown, N extends string = string>(name: UnregisteredName<N>, initialState?: S): CreateContext<S>;
