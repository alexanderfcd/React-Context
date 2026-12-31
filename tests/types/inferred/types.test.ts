// Compile-time tests: run by `npm run test:types`, never executed.
// They check the published declarations, not the sources.
import useDefault, {
  CreateContext,
  createScope,
  type CreateContextOptions,
  getCtx,
  getGlobalState,
  globalScope,
  hydrateScope,
  stateApi,
  type StateScope,
  type StateSelector,
  type StateSetter,
  type StateSubscriber,
  type StateTuple,
  type StateUpdate,
  updateCtx,
  updateGlobalState,
  useCtx,
  useGlobalReducer,
  useGlobalState,
  useReducer,
  useStateApi,
} from "react-usectx";
import { expectType } from "../assert.js";

// Aliases are the same functions.
expectType<typeof useGlobalState>()(useDefault);
expectType<typeof useGlobalState>()(useCtx);
expectType<typeof getGlobalState>()(getCtx);
expectType<typeof updateGlobalState>()(updateCtx);
expectType<typeof useGlobalReducer>()(useReducer);

// Initial states infer the state type, with literals widened.
const [count, setCount, undo, redo, countApi] = useGlobalState("count", 0);
expectType<number>()(count);
expectType<StateSetter<number>>()(setCount);
expectType<() => void>()(undo);
expectType<() => void>()(redo);
expectType<CreateContext<number>>()(countApi);
expectType<boolean>()(useGlobalState("flag", true)[0]);
expectType<string>()(useGlobalState("text", "")[0]);
expectType<number[]>()(useGlobalState("list", [1])[0]);
expectType<{ name: string }>()(useGlobalState("user", { name: "" })[0]);

// Explicit types, with and without an initial state.
expectType<StateTuple<string | null>>()(useGlobalState<string>("title"));
expectType<StateTuple<string | null>>()(
  useGlobalState<string | null>("title", null)
);
expectType<unknown>()(useGlobalState("untyped")[0]);

// Updater functions are inferred and checked.
setCount(1);
setCount((n) => {
  expectType<number>()(n);
  return n + 1;
});
// @ts-expect-error -- wrong value
setCount("1");
// @ts-expect-error -- updater returning the wrong type
setCount((n) => String(n));

// getGlobalState keeps inferring from the context, as the README shows.
const title: string = getGlobalState("title");
expectType<string>()(title);
expectType<number>()(getGlobalState<number>("count"));

// Setters.
const setInferred = updateGlobalState("count", 0);
expectType<StateSetter<number>>()(setInferred);
expectType<StateSetter<string>>()(updateGlobalState<string>("title"));
updateGlobalState("untyped")({ name: "Rick Ross" });

// Selector results, with unannotated, annotated and explicit types.
expectType<string>()(useGlobalReducer("user", (u) => `${u.first} ${u.last}`));
expectType<number>()(useGlobalReducer("user", (u: { n: number }) => u.n, true));
expectType<number[]>()(useGlobalReducer("user", (n: number) => [n]));
expectType<null>()(useGlobalReducer("user", () => null));
expectType<string>()(useGlobalReducer<string>("user", (u) => u.name));
expectType<string>()(
  useGlobalReducer<string, { name: string }>("user", (u) => {
    expectType<{ name: string }>()(u);
    return u.name;
  })
);

// Stores.
const api = stateApi<number>("count");
expectType<CreateContext<number>>()(api);
expectType<number>()(api.getState());
expectType<boolean>()(api.hasUndo());
expectType<boolean>()(api.hasRedo());
expectType<void>()(api.undo());
expectType<void>()(api.redo());
expectType<() => void>()(api.subscribe((n) => expectType<number>()(n)));
api.setState((n) => n + 1);
// @ts-expect-error -- wrong value
api.commit("1");
// @ts-expect-error -- wrong subscriber
api.subscribe((s: string) => s);
expectType<CreateContext<number>>()(new CreateContext(0, { historySize: 5 }));
expectType<CreateContext<number>>()(useStateApi("count", 0));

// Untyped stores accept anything, as before.
const untyped: CreateContext = new CreateContext();
untyped.setState("hello");
untyped.setState(123);
untyped.commit({ a: 1 });

// Scopes.
const scope: StateScope = createScope({
  initialState: { count: 1 },
  historySize: 10,
});
expectType<StateScope>()(globalScope);
expectType<StateScope>()(hydrateScope(scope.dehydrate(), { historySize: 1 }));
expectType<CreateContext<string>>()(scope.stateApi<string>("title"));
expectType<CreateContext<number>>()(scope.stateApi("count", 0));

// Remaining public types.
expectType<number | ((previous: number) => number)>()(
  null! as StateUpdate<number>
);
expectType<(state: number) => string>()(
  null! as StateSelector<number, string>
);
expectType<(state: number) => void>()(null! as StateSubscriber<number>);
expectType<number | undefined>()(({} as CreateContextOptions).historySize);

// @ts-expect-error -- names are strings
useGlobalState(1);
// @ts-expect-error -- unknown option
createScope({ history: 1 });
