# Changelog

## 2.0.0

All 1.x functions, arguments and import paths still exist. The major version is
for these changes in behavior:

- **Committing the current state again does nothing.** It used to notify
  subscribers and add a duplicate history entry. If you changed an object in
  place and committed it, commit a copy instead:
  `setUser({ ...user, name })`.
- **A function passed to a setter, `commit` or `setState` is called** with the
  latest state, and its result is stored. It used to be stored itself. To store
  a function, use `commit(() => fn)`.
- **If a subscriber commits, the others receive only the newest state, once.**
  They used to receive it twice.
- **`useCache` in `useGlobalReducer` shares results per selector function**, not
  per name. Define the selector outside the component to benefit from it.
- **React is a peer dependency** (18 or 19), so that an application cannot end
  up with two copies. npm 7 and later install it automatically.
- The undocumented second and third parameters of `CreateContext#setState`,
  which could corrupt the history, are gone.
- TypeScript: the package now ships declarations. Remove any
  `declare module "react-usectx"` stub of your own.

### Fixed

- The package could not be imported by Node as an ES module.
- Selectors returning new objects caused "Maximum update depth exceeded".
- `useGlobalReducer` threw for primitive, `null` and not yet written states.
- With `useCache`, different selectors on one state returned each other's
  results, results that were falsy were never cached, and selectors kept using
  outdated props.
- Undo and redo ignored `0`, `false`, `""`, `null` and `undefined`.
- Undo jumped to the wrong entry when an object was in the history twice.
- Lowering `settings.historySize` did not shorten an existing history.
- Names such as `toString`, `constructor` and `__proto__` were broken.
- Unsubscribing during a notification skipped the next subscriber.
- A throwing subscriber kept the remaining ones from being notified.

### Added

- `createScope`, `hydrateScope`, `StateScopeProvider`, `useScope` and
  `useStateApi` for isolated states, server rendering and hydration.
- `globalScope`, to delete states that are no longer needed.
- `subscribe` returns an unsubscribe function.
- `isInitialized` on stores.
- `CreateContext` and `useCtx` are exported from the main entry.
- TypeScript declarations, with optional type-checked names.
- `setState`, `undo` and `redo` from hooks have a stable identity.
