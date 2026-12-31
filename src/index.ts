export { useCtx as default, useCtx as useGlobalState } from "./context.js";
export {
  useCtx,
  getCtx,
  useReducer,
  updateCtx,
  getCtx as getGlobalState,
  useReducer as useGlobalReducer,
  updateCtx as updateGlobalState,
  stateApi,
  useStateApi,
  useScope,
  StateScopeProvider,
} from "./context.js";
export { createScope, hydrateScope, globalScope } from "./scope.js";
export { CreateContext } from "./create-context.js";

export type { StateTuple, StateScopeProviderProps } from "./context.js";
export type { StateScope } from "./scope.js";
export type {
  CreateContextOptions,
  GlobalStateMap,
  RegisteredName,
  ScopeOptions,
  StateSelector,
  StateSetter,
  StateSubscriber,
  StateUpdate,
} from "./types.js";
