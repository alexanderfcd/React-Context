"use client";
import { createContext, createElement, useContext, useMemo, useSyncExternalStore, } from "react";
import { globalScope } from "./scope.js";
import { createSelection } from "./selection.js";
const ScopeContext = createContext(globalScope);
/** Makes the hooks of all components below use `scope`. */
export function StateScopeProvider({ scope, children, }) {
    return createElement(ScopeContext.Provider, { value: scope }, children);
}
/** The scope of the nearest provider, or the global one. */
export function useScope() {
    return useContext(ScopeContext);
}
function useEntryState(entry) {
    return useSyncExternalStore(entry.subscribe, entry.getSnapshot, entry.getServerSnapshot);
}
export function updateCtx(name, initialState) {
    return globalScope.resolve(name, initialState).commit;
}
function useCtxValue(name) {
    return useEntryState(useScope().resolve(name));
}
/** Subscribes to a state. Despite its name this is a hook. */
export { useCtxValue as getCtx };
export function useCtx(name, initialState) {
    const entry = useScope().resolve(name, initialState);
    return [
        useEntryState(entry),
        entry.commit,
        entry.undo,
        entry.redo,
        entry.store,
    ];
}
export function useReducer(name, selector, useCache = false) {
    const entry = useScope().resolve(name);
    const selection = useMemo(() => useCache
        ? entry.sharedSelection(selector)
        : createSelection(entry, selector), [entry, selector, useCache]);
    return useSyncExternalStore(entry.subscribe, selection.getSnapshot, selection.getServerSnapshot);
}
export function stateApi(name) {
    return globalScope.resolve(name).store;
}
export function useStateApi(name, initialState) {
    return useScope().resolve(name, initialState).store;
}
