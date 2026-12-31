# react-usectx

Global React state with undo and redo, accessible by name from any component.

- No providers needed, and no dependencies besides React 18 or 19.
- Built on `useSyncExternalStore`, so it is safe with concurrent rendering.
- Undo and redo for every state.
- Isolated scopes for server rendering and independent app instances.
- Typed, and usable from plain JavaScript.

Upgrading from 1.x? See the [changelog](./CHANGELOG.md).

## Installation

```
npm i react-usectx --save
```

## Quick start

```jsx
import { useGlobalState, useGlobalReducer } from "react-usectx";

function Editor() {
  const [title, setTitle, undo, redo, api] = useGlobalState("title", "");

  return (
    <>
      <input value={title} onChange={(e) => setTitle(e.target.value)} />
      <button onClick={undo} disabled={!api.hasUndo()}>Undo</button>
      <button onClick={redo} disabled={!api.hasRedo()}>Redo</button>
    </>
  );
}

function Title() {
  const upper = useGlobalReducer("title", (title) => title.toUpperCase());
  return <h1>{upper}</h1>;
}

function Page() {
  return (
    <>
      <Editor />
      <Title />
    </>
  );
}
```

## How it works

Every name refers to one store, holding the current state, its history and its
subscribers. The store is created the first time any function uses the name, and
from then on everything using that name shares it. Any string is a valid name.

**The first access decides the initial state.** An `initialState` passed later
is ignored, even if the first access did not pass one; the state is then `null`
until something is written. If components read a state in an unpredictable
order, pass the same `initialState` everywhere, write it before rendering, or
declare it in a [scope](#scopes).

## Hooks

| Hook | Returns |
| --- | --- |
| `useGlobalState(name, initialState?)` | `[state, setState, undo, redo, api]` |
| `getGlobalState(name)` | the state |
| `useGlobalReducer(name, selector, useCache?)` | the selected value |
| `useStateApi(name, initialState?)` | the [store](#store-api), without subscribing |
| `useScope()` | the current [scope](#scopes) |

`getGlobalState` is a hook despite its name: call it only while rendering a
component. To read a state elsewhere, use `stateApi(name).getState()`.

`useGlobalState` is also the default export. `useCtx`, `getCtx`, `useReducer`
and `updateCtx` are the original names of `useGlobalState`, `getGlobalState`,
`useGlobalReducer` and `updateGlobalState`, and keep working.

`setState`, `undo`, `redo` and `api` keep the same identity between renders, so
they are safe in dependency arrays.

### Reducers and selectors

`useGlobalReducer` derives a value from a state. The component renders again
only when the derived value changes, compared with `Object.is`:

```js
const fullName = useGlobalReducer(
  "user",
  (user) => `${user.firstName} ${user.lastName}`
);
```

A selector must be pure and may return anything, including new objects. It runs
again only when the state changes or when you pass a different function. An
inline function is different on every render, which is fine for cheap selectors.
For expensive ones, or to keep a returned object's identity between renders,
define the selector outside the component or wrap it in `useCallback`:

```js
const selectDone = (todos) => todos.filter((todo) => todo.done);

function DoneList() {
  const done = useGlobalReducer("todos", selectDone);
  // ...
}
```

Pass `true` as the third argument to share the result between all components
using the same selector function, so it is computed once instead of once per
component. Only the latest result is kept.

## Outside components

```js
import { stateApi, updateGlobalState } from "react-usectx";

const setUser = updateGlobalState("user");
setUser({ name: "Rick Ross" });

stateApi("user").getState(); // { name: "Rick Ross" }
```

These are not hooks and always use the global scope. Below a
`StateScopeProvider`, use `useGlobalState` or `useStateApi` instead.

## Updating state

Pass either the next state or a function receiving the latest one:

```js
setCount(5);
setCount((count) => count + 1);
setCount((count) => count + 1); // sees the result of the line above
```

Updates apply immediately. If an updater function throws, nothing changes. To
store a function as a state, return it from an updater: `setHandler(() => fn)`.

### Treat states as immutable

Always write a new object rather than changing the existing one:

```js
setUser((user) => ({ ...user, name: "Ann" })); // right

user.name = "Ann";
setUser(user); // wrong: same object, so nothing happens
```

States are compared with `Object.is`. Writing the current state again is a
no-op: it adds no history and notifies nobody. Mutated objects would also change
inside the history, where undo could not restore them.

## Undo and redo

Every write adds the state to the history, whatever its value: `0`, `false`,
`""`, `null` and `undefined` are ordinary entries.

- `undo` and `redo` move through the history, and do nothing at its ends.
- Writing a new state after `undo` discards everything that could be redone.
- Undo stops at the initial state, or at the first write if there was none.

By default the history keeps 999 entries, including the current one, and drops
the oldest beyond that. Change the limit per state, effective from its next
write, or for a whole scope:

```js
stateApi("title").settings.historySize = 50; // 49 undo steps
createScope({ historySize: 50 });
```

`historySize: 1` turns history off.

## Store API

`stateApi(name)`, `useStateApi(name)` and the fifth item of `useGlobalState`
return the store.

```js
const api = stateApi("cart");
```

| Method | |
| --- | --- |
| `getState()` | Returns the current state. |
| `commit(update)` | Writes a state and notifies subscribers and hooks. |
| `setState(update)` | Writes a state silently. |
| `undo()`, `redo()` | Move through the history and notify. |
| `hasUndo()`, `hasRedo()` | Tell whether there is anything to undo or redo. |
| `subscribe(handler)` | Calls `handler(state)` on changes; returns an unsubscribe function. |
| `unsubscribe(handler)` | Removes a handler. |
| `isInitialized()` | Tells whether any state was ever written. |

After a silent `setState`, components show the new state whenever they next
render. The next `commit` notifies everyone, even if it writes the same state.

### Subscribing

```js
const unsubscribe = api.subscribe((cart) => console.log(cart));
unsubscribe();
```

- Handlers run synchronously, in subscription order.
- A handler subscribed twice runs twice; `unsubscribe` removes one registration.
- A handler removed during a notification is not called any more. One added
  during a notification is called from the next one on.
- If a handler commits, all handlers receive the newer state, and the outdated
  notification stops.
- If a handler throws, the others still run and the state stays updated. The
  error is then thrown from the `commit`, `undo` or `redo` that caused it, or an
  `AggregateError` if several handlers threw.

## Scopes

A scope is an isolated set of states. Without a provider, everything uses one
global scope. Give each app instance, test or server request its own:

```jsx
import { createScope, StateScopeProvider } from "react-usectx";

const scope = createScope({
  initialState: { user: { name: "Ann" }, count: 0 },
  historySize: 100,
});

<StateScopeProvider scope={scope}>
  <App />
</StateScopeProvider>;
```

All hooks below the provider use that scope. Create the scope outside
components, or keep it in `useState`, so that it survives renders.

| Method | |
| --- | --- |
| `scope.stateApi(name, initialState?)` | Returns a store of this scope. |
| `scope.has(name)` | Tells whether the store exists. |
| `scope.delete(name)`, `scope.clear()` | Forget one or all stores. |
| `scope.dehydrate()` | Returns the current states by name. |

Stores live as long as their scope. Those in the global scope, exported as
`globalScope`, stay until you delete them. Only delete states no mounted
component is using: such components keep the old store until they next render.

In tests, `afterEach(() => globalScope.clear())` gives each test a clean slate.

## Server rendering

**Do not put user data in the global scope on a server.** It is shared by all
requests, so one user could see the data of another. Create a scope per request:

```jsx
// Server
const scope = createScope({ initialState: { user: await loadUser(request) } });
const html = renderToString(
  <StateScopeProvider scope={scope}>
    <App />
  </StateScopeProvider>
);
// After rendering, so that states created by components are included.
const states = JSON.stringify(scope.dehydrate()).replace(/</g, "\\u003c");
const page = `<div id="root">${html}</div>
  <script>window.__STATES__ = ${states}</script>`;
```

```jsx
// Client
import { hydrateScope, StateScopeProvider } from "react-usectx";

const scope = hydrateScope(window.__STATES__);
hydrateRoot(
  document.getElementById("root"),
  <StateScopeProvider scope={scope}>
    <App />
  </StateScopeProvider>
);
```

- Escaping `<` as above prevents states from injecting HTML into the page.
- States must survive your serialization. JSON loses `undefined`, `Date`, `Map`
  and others; use a richer serializer if you need them. History is not included.
- `hydrateScope` hydrates every component with the server's states, even if a
  state changes before React reaches it, and then updates to the current one.
  With the global scope, such a change can cause a hydration mismatch.
- Rendering to a string in the browser below a `hydrateScope` scope also gives
  the original server states. Use a `createScope` scope for that.
- When streaming, call `dehydrate` once the stream is complete.
- The hooks are client code (`"use client"`), so with React Server Components
  use them only in client components.

## TypeScript

Types are inferred from the initial state, or given explicitly:

```ts
const [count, setCount] = useGlobalState("count", 0); // number
const [user] = useGlobalState<User>("user"); // User | null
const name = useGlobalReducer("user", (user: User) => user.name); // string
const api = stateApi<number>("count");
```

Declare your states once to have names and values checked everywhere:

```ts
declare module "react-usectx" {
  interface GlobalStateMap {
    user: { name: string } | null;
    count: number;
  }
}

const [user, setUser] = useGlobalState("user"); // { name: string } | null
setUser(5); // error
```

Include `null` in the declared type if the state may be read before anything
was written. Names that are not declared still work, so a misspelled name is not
an error.

## Performance

- Prefer `useGlobalReducer` over `useGlobalState` when a component needs only
  part of a state, so that it does not render for the rest.
- Every write calls all subscribers of that name. Keep unrelated data under
  separate names.
- History keeps old states in memory. Lower `historySize` for large states or
  frequent updates you do not need to undo.

## Development

```
npm test                # build and run the tests
npm run test:coverage   # with coverage
npm run test:types      # compile-time tests of the published types
npm run lint
npm run bench
npm run validate        # everything except the benchmark
```
