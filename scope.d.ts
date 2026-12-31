import { CreateContext } from "./create-context.js";
import type { CreateContextOptions, RegisteredName, GlobalStateMap, ScopeOptions, UnregisteredName } from "./types.js";
/** An isolated set of named states. Create one per request or app instance. */
export declare class StateScope {
    #private;
    /** Returns the store called `name`, creating it on first access. */
    stateApi<N extends RegisteredName>(name: N, initialState?: GlobalStateMap[N]): CreateContext<GlobalStateMap[N]>;
    stateApi<S = unknown, N extends string = string>(name: UnregisteredName<N>, initialState?: S): CreateContext<S>;
    has(name: string): boolean;
    /**
     * Forgets a store and its history; the next access creates a new one.
     * Components still mounted keep the old store until they render again, so
     * only delete states nothing is using.
     */
    delete(name: string): boolean;
    /** Forgets every store. See `delete`. */
    clear(): void;
    /**
     * Current states by name, for `hydrateScope` on the client. Includes initial
     * states nothing has read yet, and leaves out stores never written to.
     */
    dehydrate(): Record<string, unknown>;
}
/** Creates an isolated scope, for example for one server request. */
export declare function createScope(options?: ScopeOptions): StateScope;
/**
 * Creates the client counterpart of a scope rendered on the server.
 * Hydration always starts from `dehydratedState`, even in components React
 * hydrates after the state has already changed.
 */
export declare function hydrateScope(dehydratedState: Record<string, unknown>, options?: CreateContextOptions): StateScope;
/** The scope used wherever no other one is provided. */
export declare const globalScope: StateScope;
