import { PassThrough } from "node:stream";
import { text } from "node:stream/consumers";
import { Suspense, use } from "react";
import { renderToPipeableStream, renderToString } from "react-dom/server";
import {
  createScope,
  globalScope,
  type StateScope,
  StateScopeProvider,
  updateGlobalState,
  useGlobalReducer,
  useGlobalState,
} from "../src/index";

afterEach(() => globalScope.clear());

const User = () => {
  const [user] = useGlobalState<string>("user", "anonymous");
  const upper = useGlobalReducer("user", (u: string) => ({
    name: u.toUpperCase(),
  }));
  return (
    <p>
      {`${user} ${upper.name}`}
    </p>
  );
};

const renderScoped = (scope: StateScope) =>
  renderToString(
    <StateScopeProvider scope={scope}>
      <User />
    </StateScopeProvider>
  );

test("runs without browser globals", () => {
  expect(typeof window).toBe("undefined");
  expect(typeof document).toBe("undefined");
  expect(renderToString(<User />)).toBe("<p>anonymous ANONYMOUS</p>");
});

test("renders the current state, not the initial one", () => {
  updateGlobalState<string>("user", "old")("new");
  expect(renderToString(<User />)).toBe("<p>new NEW</p>");
  const scope = createScope({ initialState: { user: "old" } });
  scope.stateApi<string>("user").commit("new");
  expect(renderScoped(scope)).toBe("<p>new NEW</p>");
});

test("scopes of two requests do not leak into each other", () => {
  const alice = createScope({ initialState: { user: "alice" } });
  const bob = createScope({ initialState: { user: "bob" } });
  expect(renderScoped(alice)).toBe("<p>alice ALICE</p>");
  expect(renderScoped(bob)).toBe("<p>bob BOB</p>");
  expect(renderScoped(createScope())).toBe("<p>anonymous ANONYMOUS</p>");
  expect(renderScoped(alice)).toBe("<p>alice ALICE</p>");
  expect(globalScope.has("user")).toBe(false);
});

test("requests streaming at the same time stay isolated", async () => {
  const request = (user: string) => {
    const scope = createScope({ initialState: { user: `${user}-shell` } });
    let load!: () => void;
    const loaded = new Promise<void>((resolve) => {
      load = () => {
        scope.stateApi<string>("user").commit(`${user}-loaded`);
        resolve();
      };
    });
    const Late = () => {
      use(loaded);
      return <User />;
    };
    const { pipe } = renderToPipeableStream(
      <StateScopeProvider scope={scope}>
        <User />
        <Suspense fallback="loading">
          <Late />
        </Suspense>
      </StateScopeProvider>
    );
    return { load, html: text(pipe(new PassThrough())) };
  };
  const alice = request("alice");
  const bob = request("bob");
  await new Promise((resolve) => setImmediate(resolve));
  bob.load();
  await new Promise((resolve) => setImmediate(resolve));
  alice.load();
  for (const [name, other, html] of [
    ["alice", "bob", await alice.html],
    ["bob", "alice", await bob.html],
  ]) {
    expect(html).toContain(`${name}-shell`);
    expect(html).toContain(`${name}-loaded`);
    expect(html).not.toContain(other);
  }
});
