/** @jest-environment jsdom */
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { act, render } from "@testing-library/react";
import { createScope, StateScopeProvider, useGlobalReducer } from "../src/index";

setFlagsFromString("--expose-gc");
const gc = runInNewContext("gc") as () => void;

async function countAlive(refs: WeakRef<object>[]) {
  // WeakRefs stay alive until the job that created or read them has ended.
  await new Promise((resolve) => setTimeout(resolve, 0));
  gc();
  return refs.filter((ref) => ref.deref()).length;
}

const STATES = 50;

test.each([false, true])(
  "selector results do not pile up (useCache=%s)",
  async (cache) => {
    const scope = createScope({ historySize: 1 });
    const store = scope.stateApi("s", { n: 0 });
    const results: WeakRef<object>[] = [];
    const select = ({ n }: { n: number }) => {
      const result = { big: new Array(1000).fill(n) };
      results.push(new WeakRef(result));
      return result;
    };
    const View = () => useGlobalReducer("s", select, cache).big.length;
    render(
      <StateScopeProvider scope={scope}>
        <View />
      </StateScopeProvider>
    );
    for (let n = 1; n <= STATES; n++) {
      await act(async () => store.commit({ n }));
    }
    expect(results).toHaveLength(STATES + 1);
    // The current result, plus what React's alternate tree still refers to.
    expect(await countAlive(results)).toBeLessThanOrEqual(3);
  }
);

test("states beyond the history limit are released", async () => {
  const store = createScope({ historySize: 5 }).stateApi<object>("s");
  const states: WeakRef<object>[] = [];
  for (let i = 0; i < STATES; i++) {
    const state = { i };
    states.push(new WeakRef(state));
    store.commit(state);
  }
  expect(await countAlive(states)).toBe(5);
  expect(store.hasUndo()).toBe(true);
});

test("a shared cache does not keep unmounted inline selectors", async () => {
  const scope = createScope({ initialState: { s: 1 } });
  const selectors: WeakRef<object>[] = [];
  const View = () => {
    const select = (n: number) => [n];
    selectors.push(new WeakRef(select));
    return useGlobalReducer("s", select, true)[0];
  };
  for (let i = 0; i < STATES; i++) {
    render(
      <StateScopeProvider scope={scope}>
        <View />
      </StateScopeProvider>
    ).unmount();
  }
  expect(await countAlive(selectors)).toBeLessThanOrEqual(3);
  expect(scope.has("s")).toBe(true);
});
