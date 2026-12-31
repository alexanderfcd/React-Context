/** @jest-environment jsdom */
import { act } from "@testing-library/react";
import { type ReactNode, StrictMode, Suspense, use } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import {
  createScope,
  globalScope,
  hydrateScope,
  stateApi,
  type StateScope,
  StateScopeProvider,
  updateGlobalState,
  useGlobalReducer,
  useGlobalState,
} from "../src/index";

const Counter = () => {
  const [n, setN] = useGlobalState("n", 0);
  const { double } = useGlobalReducer("n", (n: number) => ({ double: n * 2 }));
  return (
    <button onClick={() => setN((n) => n + 1)}>
      {n}/{double}
    </button>
  );
};

let container: HTMLElement;
let roots: Root[];
let recovered: unknown[];

beforeEach(() => {
  container = document.body.appendChild(document.createElement("div"));
  roots = [];
  recovered = [];
});

afterEach(() => {
  act(() => roots.forEach((root) => root.unmount()));
  container.remove();
  globalScope.clear();
  // React reports every hydration mismatch it had to repair here.
  expect(recovered).toEqual([]);
});

const provide = (scope: StateScope, children: ReactNode = <Counter />) => (
  <StrictMode>
    <StateScopeProvider scope={scope}>{children}</StateScopeProvider>
  </StrictMode>
);

const hydrate = (node: ReactNode, target = container) =>
  roots.push(
    hydrateRoot(target, node, {
      onRecoverableError: (error) => recovered.push(error),
    })
  );

const serialize = (scope: StateScope) =>
  JSON.parse(JSON.stringify(scope.dehydrate()));

test("hydrates the server state and then works as usual", async () => {
  const server = createScope();
  server.stateApi<number>("n").commit(5);
  container.innerHTML = renderToString(provide(server));
  const button = container.querySelector("button")!;

  await act(async () => hydrate(provide(hydrateScope(serialize(server)))));
  expect(container.querySelector("button")).toBe(button);
  expect(button.textContent).toBe("5/10");
  act(() => button.click());
  expect(button.textContent).toBe("6/12");
});

test("dehydrates state created while rendering", async () => {
  const server = createScope();
  container.innerHTML = renderToString(provide(server));
  expect(serialize(server)).toEqual({ n: 0 });
});

test("a state changed before hydration is applied right after it", async () => {
  const server = createScope({ initialState: { n: 5 } });
  container.innerHTML = renderToString(provide(server));
  const button = container.querySelector("button")!;
  const client = hydrateScope(serialize(server));
  client.stateApi<number>("n").commit(8);

  await act(async () => hydrate(provide(client)));
  expect(container.querySelector("button")).toBe(button);
  expect(button.textContent).toBe("8/16");
});

test("a boundary hydrating after an update does not mismatch", async () => {
  const server = createScope({ initialState: { n: 5 } });
  let load!: () => void;
  const chunk: { pending?: Promise<void> } = {};
  const Late = () => {
    if (chunk.pending) use(chunk.pending);
    return <Counter />;
  };
  const page = (
    <>
      <Counter />
      <Suspense fallback="loading">
        <Late />
      </Suspense>
    </>
  );
  container.innerHTML = renderToString(provide(server, page));
  const [early, late] = container.querySelectorAll("button");

  chunk.pending = new Promise((resolve) => (load = resolve));
  const client = hydrateScope(serialize(server));
  await act(async () => hydrate(provide(client, page)));
  await act(async () => client.stateApi<number>("n").commit(6));
  expect(early!.textContent).toBe("6/12");
  expect(late!.textContent).toBe("5/10");

  await act(async () => load());
  expect(late!.isConnected).toBe(true);
  expect(late!.textContent).toBe("6/12");
});

test("two applications on one page do not share state", async () => {
  const second = container.appendChild(document.createElement("div"));
  const first = container.appendChild(document.createElement("div"));
  const a = createScope({ initialState: { n: 1 } });
  const b = createScope({ initialState: { n: 2 } });
  first.innerHTML = renderToString(provide(a));
  second.innerHTML = renderToString(provide(b));
  await act(async () => {
    hydrate(provide(hydrateScope(serialize(a))), first);
    hydrate(provide(hydrateScope(serialize(b))), second);
  });
  act(() => first.querySelector("button")!.click());
  expect(first.textContent).toBe("2/4");
  expect(second.textContent).toBe("2/4");
  act(() => second.querySelector("button")!.click());
  expect(first.textContent).toBe("2/4");
  expect(second.textContent).toBe("3/6");
});

test("the global scope hydrates when filled first, as before", async () => {
  updateGlobalState<number>("n")(7);
  container.innerHTML = renderToString(<Counter />);
  globalScope.clear();
  stateApi<number>("n").commit(7);
  await act(async () => hydrate(<Counter />));
  expect(container.textContent).toBe("7/14");
});

test("an undefined server state hydrates as undefined", async () => {
  const View = () => String(useGlobalState<unknown>("u", "initial")[0]);
  const server = createScope({ initialState: { u: undefined } });
  container.innerHTML = renderToString(provide(server, <View />));
  const client = hydrateScope(server.dehydrate());
  await act(async () => hydrate(provide(client, <View />)));
  expect(container.textContent).toBe("undefined");
});
